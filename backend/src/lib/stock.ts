/**
 * stock.ts — FIFO stock engine (Phase 3)
 *
 * Every helper takes a Prisma transaction client so the caller can run the
 * whole operation inside a single `db.$transaction(...)`, guaranteeing
 * all-or-nothing behaviour. Balances are never allowed to go negative:
 * the decrement is a single atomic `updateMany ... where qty >= n` and a
 * zero row count is turned into a 409.
 *
 * `qty` on StockMovement stores the *signed* change applied to that location's
 * balance (positive = stock in, negative = stock out). CONSUMABLE lots are
 * consumed oldest-first (FIFO) and keep their unit cost / received date when
 * transferred.
 */
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { ApiError } from './apiAuth';

export type StockTx = Prisma.TransactionClient;

export type MovementType =
  | 'RECEIVE'
  | 'TRANSFER_OUT'
  | 'TRANSFER_IN'
  | 'ADJUST'
  | 'JOB_USE'
  | 'JOB_RETURN'
  | 'CLAIM_RECEIVE';

// ─── Receive ──────────────────────────────────────────────────────────────────

export interface ReceiveInput {
  partId: number;
  locationId: number;
  qty: number;
  unitCost?: number | null;
  reason?: string | null;
  maintenanceId?: number | null;
  createdBy: number;
  /** Movement type to record — defaults to RECEIVE (CLAIM_RECEIVE for claims). */
  type?: MovementType;
}

/**
 * Add `qty` units to a location. CONSUMABLE parts open a new FIFO lot and
 * REQUIRE a unit cost; PART parts carry no lot/cost.
 */
export async function receiveStock(tx: StockTx, input: ReceiveInput) {
  const { partId, locationId, qty, createdBy } = input;
  if (!Number.isInteger(qty) || qty <= 0) throw new ApiError(400, 'qty must be a positive integer');

  const part = await tx.part.findUnique({ where: { id: partId }, select: { id: true, kind: true } });
  if (!part) throw new ApiError(404, 'Part not found');

  const isConsumable = part.kind === 'CONSUMABLE';
  const unitCost = input.unitCost ?? null;
  if (isConsumable && unitCost === null) {
    throw new ApiError(400, 'unitCost is required for CONSUMABLE parts');
  }

  let lotId: number | null = null;
  if (isConsumable) {
    const lot = await tx.stockLot.create({
      data: { partId, locationId, qtyRemaining: qty, unitCost: unitCost as number },
    });
    lotId = lot.id;
  }

  const balance = await tx.stockBalance.upsert({
    where:  { partId_locationId: { partId, locationId } },
    update: { qty: { increment: qty } },
    create: { partId, locationId, qty },
  });

  const movement = await tx.stockMovement.create({
    data: {
      type:          input.type ?? 'RECEIVE',
      partId,
      locationId,
      qty,
      balanceAfter:  balance.qty,
      unitCost:      isConsumable ? (unitCost as number) : null,
      lotId,
      maintenanceId: input.maintenanceId ?? null,
      reason:        input.reason ?? null,
      createdBy,
    },
  });

  return { balance, lotId, movement };
}

// ─── Adjust ───────────────────────────────────────────────────────────────────

export interface AdjustInput {
  partId: number;
  locationId: number;
  /** Signed change; negative reduces stock (guarded against going below zero). */
  delta: number;
  reason: string;
  createdBy: number;
}

/** Correct a balance up or down (stock-take). Never allows a negative result. */
export async function adjustStock(tx: StockTx, input: AdjustInput) {
  const { partId, locationId, delta, createdBy } = input;
  if (!Number.isInteger(delta) || delta === 0) throw new ApiError(400, 'delta must be a non-zero integer');

  let balance;
  if (delta > 0) {
    balance = await tx.stockBalance.upsert({
      where:  { partId_locationId: { partId, locationId } },
      update: { qty: { increment: delta } },
      create: { partId, locationId, qty: delta },
    });
  } else {
    const need = -delta;
    const res = await tx.stockBalance.updateMany({
      where: { partId, locationId, qty: { gte: need } },
      data:  { qty: { decrement: need } },
    });
    if (res.count === 0) throw new ApiError(409, 'Insufficient stock');
    balance = await tx.stockBalance.findUnique({
      where: { partId_locationId: { partId, locationId } },
    });
  }

  const movement = await tx.stockMovement.create({
    data: {
      type: 'ADJUST', partId, locationId, qty: delta,
      balanceAfter: balance?.qty ?? 0, reason: input.reason, createdBy,
    },
  });

  return { balance, movement };
}

// ─── Transfer ─────────────────────────────────────────────────────────────────

export interface TransferInput {
  partId: number;
  fromLocationId: number;
  toLocationId: number;
  qty: number;
  reason?: string | null;
  createdBy: number;
}

/**
 * Move `qty` units between two locations. CONSUMABLE lots are split FIFO and
 * carried to the destination with their original cost/date. A single
 * `transferGroupId` pairs the TRANSFER_OUT / TRANSFER_IN rows.
 */
export async function transferStock(tx: StockTx, input: TransferInput) {
  const { partId, fromLocationId, toLocationId, qty, createdBy } = input;
  if (!Number.isInteger(qty) || qty <= 0) throw new ApiError(400, 'qty must be a positive integer');
  if (fromLocationId === toLocationId) throw new ApiError(400, 'Source and destination must differ');

  const part = await tx.part.findUnique({ where: { id: partId }, select: { id: true, kind: true } });
  if (!part) throw new ApiError(404, 'Part not found');

  // 1) Atomically decrement the source; 0 rows changed = not enough stock.
  const dec = await tx.stockBalance.updateMany({
    where: { partId, locationId: fromLocationId, qty: { gte: qty } },
    data:  { qty: { decrement: qty } },
  });
  if (dec.count === 0) throw new ApiError(409, 'Insufficient stock at source location');

  // 2) CONSUMABLE — split oldest lots first and recreate them at the destination.
  if (part.kind === 'CONSUMABLE') {
    const lots = await tx.stockLot.findMany({
      where:   { partId, locationId: fromLocationId, qtyRemaining: { gt: 0 } },
      orderBy: [{ receivedAt: 'asc' }, { id: 'asc' }],
    });

    let remaining = qty;
    for (const lot of lots) {
      if (remaining <= 0) break;
      const take = Math.min(lot.qtyRemaining, remaining);
      await tx.stockLot.update({
        where: { id: lot.id },
        data:  { qtyRemaining: { decrement: take } },
      });
      await tx.stockLot.create({
        data: {
          partId, locationId: toLocationId, qtyRemaining: take,
          unitCost: lot.unitCost, receivedAt: lot.receivedAt, sourceLotId: lot.id,
        },
      });
      remaining -= take;
    }
    if (remaining > 0) throw new ApiError(409, 'Insufficient lot quantity at source location');
  }

  // 3) Credit the destination.
  const dest = await tx.stockBalance.upsert({
    where:  { partId_locationId: { partId, locationId: toLocationId } },
    update: { qty: { increment: qty } },
    create: { partId, locationId: toLocationId, qty },
  });
  const src = await tx.stockBalance.findUnique({
    where: { partId_locationId: { partId, locationId: fromLocationId } },
  });

  const transferGroupId = randomUUID();
  const out = await tx.stockMovement.create({
    data: {
      type: 'TRANSFER_OUT', partId, locationId: fromLocationId, qty: -qty,
      balanceAfter: src?.qty ?? 0, transferGroupId, reason: input.reason ?? null, createdBy,
    },
  });
  const inn = await tx.stockMovement.create({
    data: {
      type: 'TRANSFER_IN', partId, locationId: toLocationId, qty,
      balanceAfter: dest.qty, transferGroupId, reason: input.reason ?? null, createdBy,
    },
  });

  return { transferGroupId, out, inn };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** The single central warehouse (CENTRAL) location, or null when missing. */
export function getCentralLocation(tx: StockTx) {
  return tx.stockLocation.findFirst({ where: { type: 'CENTRAL', isActive: true } });
}
