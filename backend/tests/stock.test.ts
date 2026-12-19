import { describe, it, expect, vi, beforeEach } from 'vitest';

// ─── Mocks ────────────────────────────────────────────────────────────────────
const mocks = vi.hoisted(() => {
  const tx = {
    part:          { findUnique: vi.fn() },
    stockBalance:  { upsert: vi.fn(), updateMany: vi.fn(), findUnique: vi.fn(), findMany: vi.fn() },
    stockLot:      { create: vi.fn(), findMany: vi.fn(), update: vi.fn() },
    stockMovement: { create: vi.fn() },
    stockLocation: { findFirst: vi.fn() },
    claimRecord:   { update: vi.fn() },
  };
  const db = {
    part:          { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    stockLocation: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), findFirst: vi.fn() },
    stockBalance:  { findMany: vi.fn() },
    stockMovement: { findMany: vi.fn(), count: vi.fn() },
    claimRecord:   { findMany: vi.fn(), create: vi.fn(), findUnique: vi.fn() },
    user:          { findUnique: vi.fn() },
    auditLog:      { create: vi.fn() },
    $transaction:  vi.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  return { auth: vi.fn(), db, tx };
});

vi.mock('@/lib/db', () => ({ db: mocks.db }));
vi.mock('@/lib/auth', () => ({ auth: mocks.auth }));

import { receiveStock, adjustStock, transferStock } from '@/lib/stock';
import { GET as listParts, POST as createPart } from '@/app/api/parts/route';
import { POST as receiveRoute } from '@/app/api/stock/receive/route';
import { POST as transferRoute } from '@/app/api/stock/transfer/route';
import { GET as listMovements } from '@/app/api/stock/movements/route';
import { POST as createClaim } from '@/app/api/claims/route';
import { PATCH as patchClaim } from '@/app/api/claims/[id]/route';

const ADMIN = { id: '1', role: 'ADMIN', email: 'a@example.com', permissions: [] as string[] };
const TECH  = { id: '2', role: 'TECHNICIAN', email: 't@example.com', permissions: ['stock:view'] };
const ctx = (params: Record<string, string>) => ({ params: Promise.resolve(params) });

const jsonReq = (body: unknown, method = 'POST') => new Request('http://x', {
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ user: ADMIN });
  mocks.db.auditLog.create.mockResolvedValue({});
  mocks.tx.stockMovement.create.mockResolvedValue({ id: 1 });
  mocks.tx.stockLot.create.mockResolvedValue({ id: 100 });
});

// ─── lib/stock — FIFO engine ──────────────────────────────────────────────────

describe('receiveStock', () => {
  it('opens a FIFO lot for a CONSUMABLE and credits the balance', async () => {
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'CONSUMABLE' });
    mocks.tx.stockLot.create.mockResolvedValue({ id: 77 });
    mocks.tx.stockBalance.upsert.mockResolvedValue({ qty: 12 });

    const res = await receiveStock(mocks.tx as never, {
      partId: 5, locationId: 1, qty: 12, unitCost: 9.5, createdBy: 1,
    });

    expect(mocks.tx.stockLot.create).toHaveBeenCalledOnce();
    expect(res.lotId).toBe(77);
    const movement = mocks.tx.stockMovement.create.mock.calls[0][0].data;
    expect(movement).toMatchObject({ type: 'RECEIVE', qty: 12, balanceAfter: 12, unitCost: 9.5, lotId: 77 });
  });

  it('creates no lot for a PART and rejects a missing unitCost for CONSUMABLE', async () => {
    mocks.tx.part.findUnique.mockResolvedValue({ id: 9, kind: 'PART' });
    mocks.tx.stockBalance.upsert.mockResolvedValue({ qty: 4 });
    await receiveStock(mocks.tx as never, { partId: 9, locationId: 1, qty: 4, createdBy: 1 });
    expect(mocks.tx.stockLot.create).not.toHaveBeenCalled();

    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'CONSUMABLE' });
    await expect(
      receiveStock(mocks.tx as never, { partId: 5, locationId: 1, qty: 4, createdBy: 1 }),
    ).rejects.toMatchObject({ status: 400 });
  });
});

describe('transferStock', () => {
  it('consumes lots oldest-first and carries cost/date to the destination (FIFO)', async () => {
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'CONSUMABLE' });
    mocks.tx.stockBalance.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.stockLot.findMany.mockResolvedValue([
      { id: 1, qtyRemaining: 3, unitCost: 10, receivedAt: new Date('2026-01-01') },
      { id: 2, qtyRemaining: 5, unitCost: 12, receivedAt: new Date('2026-02-01') },
    ]);
    mocks.tx.stockBalance.upsert.mockResolvedValue({ qty: 4 });
    mocks.tx.stockBalance.findUnique.mockResolvedValue({ qty: 4 });

    const res = await transferStock(mocks.tx as never, {
      partId: 5, fromLocationId: 1, toLocationId: 2, qty: 4, createdBy: 1,
    });

    // oldest lot drained first (3), remainder (1) taken from the newer lot
    const created = mocks.tx.stockLot.create.mock.calls.map((c) => c[0].data);
    expect(created).toEqual([
      expect.objectContaining({ locationId: 2, qtyRemaining: 3, unitCost: 10, sourceLotId: 1 }),
      expect.objectContaining({ locationId: 2, qtyRemaining: 1, unitCost: 12, sourceLotId: 2 }),
    ]);

    // both movements share one transferGroupId
    const out = mocks.tx.stockMovement.create.mock.calls[0][0].data;
    const inn = mocks.tx.stockMovement.create.mock.calls[1][0].data;
    expect(out).toMatchObject({ type: 'TRANSFER_OUT', locationId: 1, qty: -4 });
    expect(inn).toMatchObject({ type: 'TRANSFER_IN', locationId: 2, qty: 4 });
    expect(out.transferGroupId).toBe(inn.transferGroupId);
    expect(res.transferGroupId).toBe(out.transferGroupId);
  });

  it('guards the source balance atomically (qty >= n) and fails with 409 when short', async () => {
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });
    mocks.tx.stockBalance.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      transferStock(mocks.tx as never, { partId: 5, fromLocationId: 1, toLocationId: 2, qty: 10, createdBy: 1 }),
    ).rejects.toMatchObject({ status: 409 });

    const where = mocks.tx.stockBalance.updateMany.mock.calls[0][0].where;
    expect(where).toMatchObject({ locationId: 1, qty: { gte: 10 } });
    expect(mocks.tx.stockBalance.upsert).not.toHaveBeenCalled();
    expect(mocks.tx.stockMovement.create).not.toHaveBeenCalled();
  });

  it('is all-or-nothing: when lots cannot cover the qty the destination is never credited', async () => {
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'CONSUMABLE' });
    mocks.tx.stockBalance.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.stockLot.findMany.mockResolvedValue([
      { id: 1, qtyRemaining: 1, unitCost: 10, receivedAt: new Date('2026-01-01') },
    ]);

    await expect(
      transferStock(mocks.tx as never, { partId: 5, fromLocationId: 1, toLocationId: 2, qty: 4, createdBy: 1 }),
    ).rejects.toMatchObject({ status: 409 });

    expect(mocks.tx.stockBalance.upsert).not.toHaveBeenCalled();
    expect(mocks.tx.stockMovement.create).not.toHaveBeenCalled();
  });
});

describe('adjustStock', () => {
  it('rejects a negative adjustment that would drop the balance below zero (409)', async () => {
    mocks.tx.stockBalance.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      adjustStock(mocks.tx as never, { partId: 5, locationId: 1, delta: -3, reason: 'damaged', createdBy: 1 }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('applies a positive adjustment and records the resulting balance', async () => {
    mocks.tx.stockBalance.upsert.mockResolvedValue({ qty: 8 });
    await adjustStock(mocks.tx as never, { partId: 5, locationId: 1, delta: 3, reason: 'stock-take', createdBy: 1 });
    const movement = mocks.tx.stockMovement.create.mock.calls[0][0].data;
    expect(movement).toMatchObject({ type: 'ADJUST', qty: 3, balanceAfter: 8, reason: 'stock-take' });
  });
});

// ─── Routes ───────────────────────────────────────────────────────────────────

describe('GET /api/parts', () => {
  it('returns 401 when unauthenticated', async () => {
    mocks.auth.mockResolvedValue(null);
    const res = await listParts(new Request('http://x/api/parts'));
    expect(res.status).toBe(401);
  });

  it('returns 400 for an invalid kind filter', async () => {
    const res = await listParts(new Request('http://x/api/parts?kind=BOGUS'));
    expect(res.status).toBe(400);
  });

  it('lists parts for an authenticated technician', async () => {
    mocks.auth.mockResolvedValue({ user: TECH });
    mocks.db.part.findMany.mockResolvedValue([{ id: 1, code: 'TN-1' }]);
    const res = await listParts(new Request('http://x/api/parts'));
    expect(res.status).toBe(200);
    expect((await res.json()).items).toHaveLength(1);
  });
});

describe('POST /api/parts', () => {
  it('returns 403 for a technician without stock:manage', async () => {
    mocks.auth.mockResolvedValue({ user: TECH });
    const res = await createPart(jsonReq({ code: 'X', name: 'Y', kind: 'PART' }));
    expect(res.status).toBe(403);
    expect(mocks.db.part.create).not.toHaveBeenCalled();
  });

  it('creates a part for an admin and writes an audit entry', async () => {
    mocks.db.part.create.mockResolvedValue({ id: 3, code: 'X', name: 'Y', kind: 'PART', unit: 'ชิ้น' });
    const res = await createPart(jsonReq({ code: 'X', name: 'Y', kind: 'PART' }));
    expect(res.status).toBe(201);
    expect(mocks.db.auditLog.create).toHaveBeenCalledOnce();
  });
});

describe('POST /api/stock/receive', () => {
  it('returns 400 when a CONSUMABLE is received without a unit cost', async () => {
    mocks.db.stockLocation.findUnique.mockResolvedValue({ id: 1 });
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'CONSUMABLE' });
    const res = await receiveRoute(jsonReq({ partId: 5, locationId: 1, qty: 3 }));
    expect(res.status).toBe(400);
  });

  it('returns 404 when the location does not exist', async () => {
    mocks.db.stockLocation.findUnique.mockResolvedValue(null);
    const res = await receiveRoute(jsonReq({ partId: 5, locationId: 999, qty: 3, unitCost: 1 }));
    expect(res.status).toBe(404);
  });
});

describe('POST /api/stock/transfer', () => {
  it('returns 409 when the source location has insufficient stock', async () => {
    mocks.db.stockLocation.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }]);
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });
    mocks.tx.stockBalance.updateMany.mockResolvedValue({ count: 0 });
    const res = await transferRoute(jsonReq({ partId: 5, fromLocationId: 1, toLocationId: 2, qty: 5 }));
    expect(res.status).toBe(409);
  });
});

describe('GET /api/stock/movements', () => {
  it('returns a paginated ledger', async () => {
    mocks.db.stockMovement.findMany.mockResolvedValue([{ id: 1 }]);
    mocks.db.stockMovement.count.mockResolvedValue(1);
    const res = await listMovements(new Request('http://x/api/stock/movements?page=1&limit=25'));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ items: [{ id: 1 }], total: 1, page: 1, limit: 25 });
  });

  it('returns 400 for an unknown movement type', async () => {
    const res = await listMovements(new Request('http://x/api/stock/movements?type=NOPE'));
    expect(res.status).toBe(400);
  });
});

describe('POST /api/claims', () => {
  it('returns 400 when the part is not a PART', async () => {
    mocks.db.part.findUnique.mockResolvedValue({ id: 5, kind: 'CONSUMABLE' });
    const res = await createClaim(jsonReq({
      claimNo: 'C-1', supplierName: 'ACME', partId: 5, qty: 1, sentAt: '2026-01-01',
    }));
    expect(res.status).toBe(400);
  });

  it('creates a claim for an admin', async () => {
    mocks.db.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });
    mocks.db.claimRecord.create.mockResolvedValue({ id: 11, status: 'PENDING' });
    const res = await createClaim(jsonReq({
      claimNo: 'C-1', supplierName: 'ACME', partId: 5, qty: 1, sentAt: '2026-01-01',
    }));
    expect(res.status).toBe(201);
  });
});

describe('PATCH /api/claims/[id]', () => {
  it('credits central stock when a claim is marked RECEIVED', async () => {
    mocks.db.claimRecord.findUnique.mockResolvedValue({ id: 7, partId: 5, qty: 2, status: 'PENDING', claimNo: 'C-7', note: null });
    mocks.tx.stockLocation.findFirst.mockResolvedValue({ id: 1, type: 'CENTRAL' });
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });
    mocks.tx.stockBalance.upsert.mockResolvedValue({ qty: 2 });
    mocks.tx.claimRecord.update.mockResolvedValue({ id: 7, status: 'RECEIVED' });

    const res = await patchClaim(jsonReq({ status: 'RECEIVED' }, 'PATCH'), ctx({ id: '7' }));

    expect(res.status).toBe(200);
    expect(mocks.tx.stockMovement.create).toHaveBeenCalledOnce();
    expect(mocks.tx.stockMovement.create.mock.calls[0][0].data).toMatchObject({
      type: 'CLAIM_RECEIVE', partId: 5, locationId: 1, qty: 2,
    });
  });

  it('returns 409 when trying to re-open a processed claim', async () => {
    mocks.db.claimRecord.findUnique.mockResolvedValue({ id: 7, partId: 5, qty: 2, status: 'RECEIVED' });
    const res = await patchClaim(jsonReq({ status: 'REJECTED' }, 'PATCH'), ctx({ id: '7' }));
    expect(res.status).toBe(409);
  });
});
