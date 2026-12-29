/**
 * Stock moves. Each function takes a transaction, so a move happens fully or not at all.
 * A balance never goes below zero: the decrease only matches a row that holds enough.
 * CONSUMABLE parts live in lots with a cost and leave oldest first.
 */
import type { Prisma } from '@prisma/client';

import type { Tx } from './db';
import { UserError } from './errors';

export const PART_KINDS = { PART: 'อะไหล่', CONSUMABLE: 'วัสดุสิ้นเปลือง (หมึก ดรัม)' } as const;

export const CLAIM_STATUS = { PENDING: 'รอผู้ขาย', RECEIVED: 'ได้ของแล้ว', REJECTED: 'เคลมไม่ผ่าน' };

export const MOVEMENTS = {
  RECEIVE: 'รับเข้า', TRANSFER: 'โอน', ADJUST: 'ปรับยอด', JOB_USE: 'เบิกใช้ในงาน', JOB_RETURN: 'คืนจากงาน', CLAIM: 'รับของเคลม',
} as const;
export type MovementType = keyof typeof MOVEMENTS;

interface Move { partId: number; locationId: number; qty: number; userId: number; note?: string | null; repairId?: number }

async function getPart(tx: Tx, id: number) {
  const part = await tx.part.findUnique({ where: { id } });
  if (!part) throw new UserError('ไม่พบอะไหล่นี้');
  return part;
}

function checkQty(qty: number) {
  if (!Number.isInteger(qty) || qty <= 0) throw new UserError('จำนวนต้องเป็นจำนวนเต็มที่มากกว่า 0');
}

interface Lot { qty: number; unitCost: Prisma.Decimal | string; receivedAt?: Date }

async function put(tx: Tx, type: MovementType, move: Move, lots: Lot[]) {
  const { partId, locationId, qty } = move;
  for (const lot of lots) {
    await tx.stockLot.create({
      data: { partId, locationId, qtyLeft: lot.qty, unitCost: lot.unitCost, receivedAt: lot.receivedAt },
    });
  }
  const balance = await tx.stockBalance.upsert({
    where: { partId_locationId: { partId, locationId } },
    update: { qty: { increment: qty } },
    create: { partId, locationId, qty },
  });
  await log(tx, type, move, qty, balance.qty, lots);
}

async function take(tx: Tx, type: MovementType, move: Move, consumable: boolean): Promise<Lot[]> {
  const { partId, locationId, qty } = move;
  const { count } = await tx.stockBalance.updateMany({
    where: { partId, locationId, qty: { gte: qty } }, data: { qty: { decrement: qty } },
  });
  if (count === 0) throw new UserError('ของที่จุดนี้มีไม่พอ');
  const lots: Lot[] = [];
  if (consumable) {
    let left = qty;
    const rows = await tx.stockLot.findMany({
      where: { partId, locationId, qtyLeft: { gt: 0 } }, orderBy: [{ receivedAt: 'asc' }, { id: 'asc' }],
    });
    for (const lot of rows) {
      if (left === 0) break;
      const used = Math.min(lot.qtyLeft, left);
      await tx.stockLot.update({ where: { id: lot.id }, data: { qtyLeft: { decrement: used } } });
      lots.push({ qty: used, unitCost: lot.unitCost, receivedAt: lot.receivedAt });
      left -= used;
    }
    if (left > 0) throw new UserError('ล็อตของอะไหล่นี้ไม่ตรงกับยอดคงเหลือ แจ้งผู้ดูแลให้ปรับยอด');
  }
  const balance = await tx.stockBalance.findUnique({ where: { partId_locationId: { partId, locationId } } });
  await log(tx, type, move, -qty, balance?.qty ?? 0, lots);
  return lots;
}

const totalCost = (lots: Lot[]) =>
  lots.length > 0 ? (lots.reduce((sum, l) => sum + l.qty * Math.round(Number(l.unitCost) * 100), 0) / 100).toFixed(2) : null;

const log = (tx: Tx, type: MovementType, move: Move, qty: number, balanceAfter: number, lots: Lot[]) =>
  tx.stockMovement.create({
    data: {
      type, partId: move.partId, locationId: move.locationId, qty, balanceAfter, cost: totalCost(lots),
      repairId: move.repairId, note: move.note, userId: move.userId,
    },
  });

/** Goods in. A CONSUMABLE opens a new lot and needs its cost per unit. */
export async function receiveStock(tx: Tx, move: Move & { unitCost?: string | null }, type: MovementType = 'RECEIVE') {
  checkQty(move.qty);
  const part = await getPart(tx, move.partId);
  if (part.kind !== 'CONSUMABLE') return put(tx, type, move, []);
  if (move.unitCost == null) {
    throw new UserError('วัสดุสิ้นเปลืองต้องใส่ต้นทุนต่อหน่วย', { unitCost: 'กรุณาใส่ต้นทุนต่อหน่วย' });
  }
  return put(tx, type, move, [{ qty: move.qty, unitCost: move.unitCost }]);
}

/** Lots keep their cost and date at the new place. */
export async function transferStock(tx: Tx, move: Move & { toLocationId: number }) {
  checkQty(move.qty);
  if (move.locationId === move.toLocationId) throw new UserError('ต้นทางกับปลายทางต้องไม่ใช่ที่เดียวกัน');
  const part = await getPart(tx, move.partId);
  const lots = await take(tx, 'TRANSFER', move, part.kind === 'CONSUMABLE');
  await put(tx, 'TRANSFER', { ...move, locationId: move.toLocationId }, lots);
}

/** Corrects a balance after a stock count. `qty` is signed. */
export async function adjustStock(tx: Tx, move: Move) {
  if (!Number.isInteger(move.qty) || move.qty === 0) throw new UserError('จำนวนที่ปรับต้องเป็นจำนวนเต็มและไม่เป็น 0');
  const part = await getPart(tx, move.partId);
  const consumable = part.kind === 'CONSUMABLE';
  if (move.qty < 0) return void (await take(tx, 'ADJUST', { ...move, qty: -move.qty }, consumable));
  if (!consumable) return put(tx, 'ADJUST', move, []);
  const last = await tx.stockLot.findFirst({ where: { partId: move.partId }, orderBy: { id: 'desc' } });
  if (!last) throw new UserError('วัสดุนี้ยังไม่มีต้นทุน ใช้การรับเข้าแทนการปรับยอด');
  return put(tx, 'ADJUST', move, [{ qty: move.qty, unitCost: last.unitCost }]);
}

export async function takeForJob(tx: Tx, move: Move & { repairId: number }) {
  checkQty(move.qty);
  const part = await getPart(tx, move.partId);
  await take(tx, 'JOB_USE', move, part.kind === 'CONSUMABLE');
}

/** Puts unused parts back at the average cost they left with. */
export async function returnFromJob(tx: Tx, move: Move & { repairId: number }) {
  checkQty(move.qty);
  const part = await getPart(tx, move.partId);
  // Locks the job row, so two returns at once cannot both see the same parts as still out.
  await tx.$queryRaw`SELECT id FROM RepairJob WHERE id = ${move.repairId} FOR UPDATE`;
  const moved = await tx.stockMovement.groupBy({
    by: ['type'], where: { repairId: move.repairId, partId: move.partId }, _sum: { qty: true, cost: true },
  });
  const sum = (type: MovementType) => moved.find((m) => m.type === type)?._sum;
  const out = -(sum('JOB_USE')?.qty ?? 0) - (sum('JOB_RETURN')?.qty ?? 0);
  if (move.qty > out) throw new UserError(`คืนได้ไม่เกินจำนวนที่เบิกไปในงานนี้ (${out})`);
  const cost = Number(sum('JOB_USE')?.cost ?? 0) - Number(sum('JOB_RETURN')?.cost ?? 0);
  const lots = part.kind === 'CONSUMABLE' ? [{ qty: move.qty, unitCost: (cost / out).toFixed(2) }] : [];
  await put(tx, 'JOB_RETURN', move, lots);
}

/** Parts still out on a job, one row per part. */
export async function partsOnJob(tx: Tx, repairId: number) {
  const moved = await tx.stockMovement.groupBy({ by: ['partId'], where: { repairId }, _sum: { qty: true } });
  const parts = await tx.part.findMany({ where: { id: { in: moved.map((m) => m.partId) } }, orderBy: { code: 'asc' } });
  return parts
    .map((part) => ({ part, qty: -(moved.find((m) => m.partId === part.id)?._sum.qty ?? 0) }))
    .filter((row) => row.qty > 0);
}

/** The central store, created on first use. */
export async function centralStore(tx: Tx) {
  return (await tx.stockLocation.findFirst({ where: { type: 'CENTRAL' } }))
    ?? tx.stockLocation.create({ data: { name: 'คลังกลาง', type: 'CENTRAL' } });
}

/** Places a technician can take from: the central store and their own bag. */
export const ownPlaces = (userId: number) => ({ OR: [{ type: 'CENTRAL' }, { userId }] });

/** Parts at or below their minimum in the central store. */
export async function lowStock(tx: Tx) {
  const parts = await tx.part.findMany({
    where: { isActive: true, minQty: { not: null } },
    include: { balances: { where: { location: { type: 'CENTRAL' } } } }, orderBy: { code: 'asc' },
  });
  return parts
    .map(({ balances, ...part }) => ({ ...part, qty: balances.reduce((sum, b) => sum + b.qty, 0) }))
    .filter((part) => part.qty <= (part.minQty ?? 0));
}

/** The place for parts a member of staff carries, created on first use. */
export async function placeOf(tx: Tx, userId: number) {
  const user = await tx.user.findUnique({ where: { id: userId, isActive: true }, include: { stockLocation: true } });
  if (!user) throw new UserError('ไม่พบช่างคนนี้');
  return user.stockLocation ?? tx.stockLocation.create({ data: { name: user.name, type: 'TECHNICIAN', userId } });
}
