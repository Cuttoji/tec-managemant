import { describe, it, expect, vi, beforeEach } from 'vitest';

// ─── Mocks ────────────────────────────────────────────────────────────────────
const mocks = vi.hoisted(() => {
  const tx = {
    part:           { findUnique: vi.fn() },
    stockBalance:   { upsert: vi.fn(), updateMany: vi.fn(), findUnique: vi.fn(), findMany: vi.fn() },
    stockLot:       { create: vi.fn(), findMany: vi.fn(), update: vi.fn() },
    stockMovement:  { create: vi.fn() },
    maintenanceLog: { findUnique: vi.fn() },
  };
  const db = {
    part:           { findUnique: vi.fn() },
    maintenanceLog: { findUnique: vi.fn() },
    auditLog:       { create: vi.fn() },
    $transaction:   vi.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  return { auth: vi.fn(), db, tx };
});

vi.mock('@/lib/db', () => ({ db: mocks.db }));
vi.mock('@/lib/auth', () => ({ auth: mocks.auth }));

import { useStockForJob, returnStockForJob } from '@/lib/stock';
import { POST as stockUseRoute } from '@/app/api/maintenance/[id]/stock-use/route';
import { POST as stockReturnRoute } from '@/app/api/maintenance/[id]/stock-return/route';

const ADMIN = { id: '1', role: 'ADMIN', email: 'a@example.com', permissions: ['stock:manage'] as string[] };
const TECH_OWNER  = { id: '2', role: 'TECHNICIAN', email: 't1@example.com', permissions: ['maintenance:complete', 'stock:view'] as string[] };
const TECH_OTHER  = { id: '3', role: 'TECHNICIAN', email: 't2@example.com', permissions: ['maintenance:complete', 'stock:view'] as string[] };
const NOPERM = { id: '4', role: 'TECHNICIAN', email: 't3@example.com', permissions: ['stock:view'] as string[] };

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

// =============================================================================
// lib/stock — useStockForJob (JOB_USE)
// =============================================================================

describe('useStockForJob', () => {
  it('CONSUMABLE: decrements balance, consumes FIFO lots, creates JOB_USE movement', async () => {
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'CONSUMABLE' });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'IN_PROGRESS' });
    mocks.tx.stockBalance.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.stockBalance.findUnique.mockResolvedValue({ qty: 3 });
    mocks.tx.stockLot.findMany.mockResolvedValue([
      { id: 10, qtyRemaining: 5, receivedAt: new Date('2026-01-01'), unitCost: 10 },
      { id: 11, qtyRemaining: 5, receivedAt: new Date('2026-01-02'), unitCost: 11 },
    ]);
    mocks.tx.stockLot.update.mockResolvedValue({});

    const res = await useStockForJob(mocks.tx as never, {
      partId: 5, locationId: 1, qty: 7, maintenanceId: 9, createdBy: 1, reason: 'ใช้ซ่อมเครื่องพิมพ์',
    });

    expect(mocks.tx.stockBalance.updateMany).toHaveBeenCalledWith({
      where: { partId: 5, locationId: 1, qty: { gte: 7 } },
      data:  { qty: { decrement: 7 } },
    });
    // FIFO: take 5 from lot 10, 2 from lot 11
    expect(mocks.tx.stockLot.update).toHaveBeenCalledTimes(2);
    expect(mocks.tx.stockLot.update).toHaveBeenNthCalledWith(1, { where: { id: 10 }, data: { qtyRemaining: { decrement: 5 } } });
    expect(mocks.tx.stockLot.update).toHaveBeenNthCalledWith(2, { where: { id: 11 }, data: { qtyRemaining: { decrement: 2 } } });
    const movementArg = mocks.tx.stockMovement.create.mock.calls[0][0].data;
    expect(movementArg).toMatchObject({
      type: 'JOB_USE', partId: 5, locationId: 1, qty: -7, balanceAfter: 3,
      maintenanceId: 9, reason: 'ใช้ซ่อมเครื่องพิมพ์', createdBy: 1,
    });
    expect(res.movement.type).toBeUndefined(); // mock returns { id: 1 } without type; assert via call args above
  });

  it('PART: decrements balance, no lot, creates JOB_USE movement', async () => {
    mocks.tx.part.findUnique.mockResolvedValue({ id: 6, kind: 'PART' });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'OPEN' });
    mocks.tx.stockBalance.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.stockBalance.findUnique.mockResolvedValue({ qty: 10 });

    const res = await useStockForJob(mocks.tx as never, {
      partId: 6, locationId: 1, qty: 3, maintenanceId: 9, createdBy: 1,
    });

    expect(mocks.tx.stockLot.create).not.toHaveBeenCalled();
    expect(mocks.tx.stockLot.findMany).not.toHaveBeenCalled();
    const movementArg = mocks.tx.stockMovement.create.mock.calls[0][0].data;
    expect(movementArg.type).toBe('JOB_USE');
    expect(movementArg.qty).toBe(-3);
    expect(res.balance).not.toBeNull();
    expect(res.balance!.qty).toBe(10);
  });

  it('rejects when part not found', async () => {
    mocks.tx.part.findUnique.mockResolvedValue(null);
    await expect(
      useStockForJob(mocks.tx as never, { partId: 999, locationId: 1, qty: 1, maintenanceId: 9, createdBy: 1 }),
    ).rejects.toMatchObject({ status: 404, message: 'Part not found' });
  });

  it('rejects when maintenance job not found', async () => {
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue(null);
    await expect(
      useStockForJob(mocks.tx as never, { partId: 5, locationId: 1, qty: 1, maintenanceId: 999, createdBy: 1 }),
    ).rejects.toMatchObject({ status: 404, message: 'Maintenance job not found' });
  });

  it('rejects when job is already COMPLETED', async () => {
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'COMPLETED' });
    await expect(
      useStockForJob(mocks.tx as never, { partId: 5, locationId: 1, qty: 1, maintenanceId: 9, createdBy: 1 }),
    ).rejects.toMatchObject({ status: 409, message: 'Cannot use stock on a completed or reviewed job' });
  });

  it('rejects with 409 when insufficient stock', async () => {
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'OPEN' });
    mocks.tx.stockBalance.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      useStockForJob(mocks.tx as never, { partId: 5, locationId: 1, qty: 100, maintenanceId: 9, createdBy: 1 }),
    ).rejects.toMatchObject({ status: 409, message: 'Insufficient stock at this location' });
  });

  it('rejects with 409 when insufficient lot quantity (CONSUMABLE)', async () => {
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'CONSUMABLE' });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'IN_PROGRESS' });
    mocks.tx.stockBalance.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.stockBalance.findUnique.mockResolvedValue({ qty: 0 });
    mocks.tx.stockLot.findMany.mockResolvedValue([
      { id: 10, qtyRemaining: 2, receivedAt: new Date(), unitCost: 10 },
    ]);
    mocks.tx.stockLot.update.mockResolvedValue({});
    await expect(
      useStockForJob(mocks.tx as never, { partId: 5, locationId: 1, qty: 10, maintenanceId: 9, createdBy: 1 }),
    ).rejects.toMatchObject({ status: 409, message: 'Insufficient lot quantity at this location' });
  });
});

// =============================================================================
// lib/stock — returnStockForJob (JOB_RETURN)
// =============================================================================

describe('returnStockForJob', () => {
  it('CONSUMABLE with unitCost: opens lot, credits balance, creates JOB_RETURN movement', async () => {
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'CONSUMABLE' });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'COMPLETED' });
    mocks.tx.stockBalance.upsert.mockResolvedValue({ qty: 8 });

    const res = await returnStockForJob(mocks.tx as never, {
      partId: 5, locationId: 1, qty: 4, maintenanceId: 9, unitCost: 10.5,
      createdBy: 1, reason: 'คืนของที่เหลือจากงานซ่อม',
    });

    expect(mocks.tx.stockLot.create).toHaveBeenCalledWith({
      data: { partId: 5, locationId: 1, qtyRemaining: 4, unitCost: 10.5 },
    });
    expect(mocks.tx.stockBalance.upsert).toHaveBeenCalledWith({
      where: { partId_locationId: { partId: 5, locationId: 1 } },
      update: { qty: { increment: 4 } },
      create: { partId: 5, locationId: 1, qty: 4 },
    });
    const movementArg = mocks.tx.stockMovement.create.mock.calls[0][0].data;
    expect(movementArg).toMatchObject({
      type: 'JOB_RETURN', partId: 5, locationId: 1, qty: 4, balanceAfter: 8,
      maintenanceId: 9, unitCost: 10.5, lotId: 100, reason: 'คืนของที่เหลือจากงานซ่อม', createdBy: 1,
    });
    expect(res.lotId).toBe(100);
  });

  it('PART: credits balance, no lot, creates JOB_RETURN movement', async () => {
    mocks.tx.part.findUnique.mockResolvedValue({ id: 6, kind: 'PART' });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'COMPLETED' });
    mocks.tx.stockBalance.upsert.mockResolvedValue({ qty: 10 });

    const res = await returnStockForJob(mocks.tx as never, {
      partId: 6, locationId: 1, qty: 3, maintenanceId: 9, createdBy: 1,
    });

    expect(mocks.tx.stockLot.create).not.toHaveBeenCalled();
    const movementArg = mocks.tx.stockMovement.create.mock.calls[0][0].data;
    expect(movementArg.type).toBe('JOB_RETURN');
    expect(movementArg.qty).toBe(3);
    expect(movementArg.unitCost).toBeNull();
    expect(res.balance.qty).toBe(10);
  });

  it('rejects CONSUMABLE without unitCost', async () => {
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'CONSUMABLE' });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'COMPLETED' });
    await expect(
      returnStockForJob(mocks.tx as never, { partId: 5, locationId: 1, qty: 1, maintenanceId: 9, createdBy: 1 }),
    ).rejects.toMatchObject({ status: 400, message: 'unitCost is required for CONSUMABLE parts' });
  });

  it('rejects when part not found', async () => {
    mocks.tx.part.findUnique.mockResolvedValue(null);
    await expect(
      returnStockForJob(mocks.tx as never, { partId: 999, locationId: 1, qty: 1, maintenanceId: 9, createdBy: 1 }),
    ).rejects.toMatchObject({ status: 404, message: 'Part not found' });
  });

  it('rejects when maintenance job not found', async () => {
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue(null);
    await expect(
      returnStockForJob(mocks.tx as never, { partId: 5, locationId: 1, qty: 1, maintenanceId: 999, createdBy: 1 }),
    ).rejects.toMatchObject({ status: 404, message: 'Maintenance job not found' });
  });
});

// =============================================================================
// API routes — POST /api/maintenance/[id]/stock-use
// =============================================================================

describe('POST /api/maintenance/[id]/stock-use', () => {
  it('ADMIN with stock:manage can use stock on any job', async () => {
    mocks.auth.mockResolvedValue({ user: ADMIN });
    mocks.db.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'IN_PROGRESS', technicianId: 2 });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'IN_PROGRESS' });
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });
    mocks.tx.stockBalance.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.stockBalance.findUnique.mockResolvedValue({ qty: 5 });

    const res = await stockUseRoute(jsonReq({ partId: 5, locationId: 1, qty: 2 }), ctx({ id: '9' }));
    expect(res.status).toBe(201);
    const movementArg = mocks.tx.stockMovement.create.mock.calls[0][0].data;
    expect(movementArg.type).toBe('JOB_USE');
    expect(movementArg.maintenanceId).toBe(9);
  });

  it('TECHNICIAN with maintenance:complete can use stock on their own assigned job', async () => {
    mocks.auth.mockResolvedValue({ user: TECH_OWNER });
    mocks.db.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'OPEN', technicianId: 2 });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'OPEN' });
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });
    mocks.tx.stockBalance.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.stockBalance.findUnique.mockResolvedValue({ qty: 5 });

    const res = await stockUseRoute(jsonReq({ partId: 5, locationId: 1, qty: 2 }), ctx({ id: '9' }));
    expect(res.status).toBe(201);
  });

  it('TECHNICIAN cannot use stock on another technician\'s job', async () => {
    mocks.auth.mockResolvedValue({ user: TECH_OTHER });
    mocks.db.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'OPEN', technicianId: 2 });
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });

    const res = await stockUseRoute(jsonReq({ partId: 5, locationId: 1, qty: 2 }), ctx({ id: '9' }));
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error).toContain('ไม่ใช่ช่างผู้รับงานนี้');
  });

  it('user without maintenance:complete or stock:manage gets 403', async () => {
    mocks.auth.mockResolvedValue({ user: NOPERM });
    mocks.db.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'OPEN', technicianId: 4 });
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });

    const res = await stockUseRoute(jsonReq({ partId: 5, locationId: 1, qty: 2 }), ctx({ id: '9' }));
    expect(res.status).toBe(403);
  });

  it('returns 404 when job not found', async () => {
    mocks.auth.mockResolvedValue({ user: ADMIN });
    mocks.db.maintenanceLog.findUnique.mockResolvedValue(null);

    const res = await stockUseRoute(jsonReq({ partId: 5, locationId: 1, qty: 2 }), ctx({ id: '999' }));
    expect(res.status).toBe(404);
  });

  it('returns 409 when job is COMPLETED', async () => {
    mocks.auth.mockResolvedValue({ user: ADMIN });
    mocks.db.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'COMPLETED', technicianId: 2 });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'COMPLETED' });
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });

    const res = await stockUseRoute(jsonReq({ partId: 5, locationId: 1, qty: 2 }), ctx({ id: '9' }));
    expect(res.status).toBe(409);
  });

  it('returns 409 when insufficient stock', async () => {
    mocks.auth.mockResolvedValue({ user: ADMIN });
    mocks.db.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'OPEN', technicianId: 2 });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'OPEN' });
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });
    mocks.tx.stockBalance.updateMany.mockResolvedValue({ count: 0 });

    const res = await stockUseRoute(jsonReq({ partId: 5, locationId: 1, qty: 100 }), ctx({ id: '9' }));
    expect(res.status).toBe(409);
  });
});

// =============================================================================
// API routes — POST /api/maintenance/[id]/stock-return
// =============================================================================

describe('POST /api/maintenance/[id]/stock-return', () => {
  it('ADMIN with stock:manage can return stock on any job', async () => {
    mocks.auth.mockResolvedValue({ user: ADMIN });
    mocks.db.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'COMPLETED' });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'COMPLETED' });
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'CONSUMABLE' });
    mocks.tx.stockBalance.upsert.mockResolvedValue({ qty: 8 });

    const res = await stockReturnRoute(jsonReq({ partId: 5, locationId: 1, qty: 4, unitCost: 10.5 }), ctx({ id: '9' }));
    expect(res.status).toBe(201);
    const movementArg = mocks.tx.stockMovement.create.mock.calls[0][0].data;
    expect(movementArg.type).toBe('JOB_RETURN');
    expect(movementArg.maintenanceId).toBe(9);
  });

  it('TECHNICIAN with maintenance:complete can return stock on their own assigned job', async () => {
    mocks.auth.mockResolvedValue({ user: TECH_OWNER });
    mocks.db.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'COMPLETED', technicianId: 2 });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'COMPLETED' });
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });
    mocks.tx.stockBalance.upsert.mockResolvedValue({ qty: 10 });

    const res = await stockReturnRoute(jsonReq({ partId: 5, locationId: 1, qty: 3 }), ctx({ id: '9' }));
    expect(res.status).toBe(201);
  });

  it('TECHNICIAN cannot return stock on another technician\'s job', async () => {
    mocks.auth.mockResolvedValue({ user: TECH_OTHER });
    mocks.db.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'COMPLETED', technicianId: 2 });
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });

    const res = await stockReturnRoute(jsonReq({ partId: 5, locationId: 1, qty: 3 }), ctx({ id: '9' }));
    expect(res.status).toBe(403);
  });

  it('returns 400 for CONSUMABLE without unitCost', async () => {
    mocks.auth.mockResolvedValue({ user: ADMIN });
    mocks.db.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'COMPLETED' });
    mocks.tx.maintenanceLog.findUnique.mockResolvedValue({ id: 9, status: 'COMPLETED' });
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'CONSUMABLE' });

    const res = await stockReturnRoute(jsonReq({ partId: 5, locationId: 1, qty: 4 }), ctx({ id: '9' }));
    expect(res.status).toBe(400);
  });

  it('returns 404 when job not found', async () => {
    mocks.auth.mockResolvedValue({ user: ADMIN });
    mocks.tx.part.findUnique.mockResolvedValue({ id: 5, kind: 'PART' });
    mocks.db.maintenanceLog.findUnique.mockResolvedValue(null);

    const res = await stockReturnRoute(jsonReq({ partId: 5, locationId: 1, qty: 3 }), ctx({ id: '999' }));
    expect(res.status).toBe(404);
  });
});
