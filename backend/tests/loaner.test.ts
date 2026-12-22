import { describe, it, expect, vi, beforeEach } from 'vitest';

// ─── Mocks ────────────────────────────────────────────────────────────────────
const mocks = vi.hoisted(() => {
  const tx = {
    asset:        { findUnique: vi.fn() },
    user:         { findUnique: vi.fn() },
    loanerLoan:   { create: vi.fn(), findUnique: vi.fn(), update: vi.fn(), delete: vi.fn(), findMany: vi.fn(), count: vi.fn() },
  };
  const db = {
    asset:        { findUnique: vi.fn() },
    user:         { findUnique: vi.fn() },
    loanerLoan:   { findUnique: vi.fn(), findMany: vi.fn(), count: vi.fn(), update: vi.fn(), delete: vi.fn() },
    auditLog:     { create: vi.fn() },
    $transaction: vi.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  return { auth: vi.fn(), db, tx };
});

vi.mock('@/lib/db', () => ({ db: mocks.db }));
vi.mock('@/lib/auth', () => ({ auth: mocks.auth }));

import { createLoanerLoan, returnLoanerLoan } from '@/lib/loaner';
import { GET as listLoans, POST as createLoan } from '@/app/api/loaner-loans/route';
import { PATCH as patchLoan, DELETE as deleteLoan } from '@/app/api/loaner-loans/[id]/route';
import { POST as returnLoan } from '@/app/api/loaner-loans/[id]/return/route';

const ADMIN = { id: '1', role: 'ADMIN', email: 'a@example.com', permissions: ['loaner:manage'] as string[] };
const TECH  = { id: '2', role: 'TECHNICIAN', email: 't@example.com', permissions: [] as string[] };
const NOPERM = { id: '3', role: 'TECHNICIAN', email: 'n@example.com', permissions: [] as string[] };

const ctx = (params: Record<string, string>) => ({ params: Promise.resolve(params) });

const jsonReq = (body: unknown, method = 'POST') => new Request('http://x', {
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ user: ADMIN });
  mocks.db.auditLog = { create: vi.fn().mockResolvedValue({}) };
});

// =============================================================================
// lib/loaner — createLoanerLoan
// =============================================================================

describe('createLoanerLoan', () => {
  it('creates a LOANED loan with asset + technician include', async () => {
    mocks.tx.asset.findUnique.mockResolvedValue({ id: 5, isActive: true });
    mocks.tx.user.findUnique.mockResolvedValue({ id: 2, role: 'TECHNICIAN', isActive: true });
    mocks.tx.loanerLoan.create.mockResolvedValue({
      id: 7, assetId: 5, technicianId: 2, status: 'LOANED', createdBy: 1,
      asset: { id: 5, assetTag: 'A-001', serialNumber: 'S1', model: 'M1', type: 'PRINTER' },
      technician: { id: 2, name: 'สมชาย', email: 't@x.com' },
    });

    const res = await createLoanerLoan(mocks.tx as never, {
      assetId: 5, technicianId: 2, dueDate: '2026-12-31', notes: 'ยืมสำรอง', createdBy: 1,
    });

    expect(mocks.tx.loanerLoan.create).toHaveBeenCalledTimes(1);
    const call = mocks.tx.loanerLoan.create.mock.calls[0][0];
    expect(call.data).toMatchObject({ assetId: 5, technicianId: 2, status: 'LOANED', createdBy: 1, notes: 'ยืมสำรอง' });
    expect(call.include).toBeDefined();
    expect(res.loan.status).toBe('LOANED');
  });

  it('rejects when asset not found', async () => {
    mocks.tx.asset.findUnique.mockResolvedValue(null);
    await expect(
      createLoanerLoan(mocks.tx as never, { assetId: 999, technicianId: 2, createdBy: 1 }),
    ).rejects.toMatchObject({ status: 404, message: 'Asset not found' });
  });

  it('rejects when asset inactive', async () => {
    mocks.tx.asset.findUnique.mockResolvedValue({ id: 5, isActive: false });
    await expect(
      createLoanerLoan(mocks.tx as never, { assetId: 5, technicianId: 2, createdBy: 1 }),
    ).rejects.toMatchObject({ status: 409, message: 'Asset is not active' });
  });

  it('rejects when technician not found', async () => {
    mocks.tx.asset.findUnique.mockResolvedValue({ id: 5, isActive: true });
    mocks.tx.user.findUnique.mockResolvedValue(null);
    await expect(
      createLoanerLoan(mocks.tx as never, { assetId: 5, technicianId: 2, createdBy: 1 }),
    ).rejects.toMatchObject({ status: 404, message: 'Technician not found' });
  });

  it('rejects when borrower is not TECHNICIAN', async () => {
    mocks.tx.asset.findUnique.mockResolvedValue({ id: 5, isActive: true });
    mocks.tx.user.findUnique.mockResolvedValue({ id: 1, role: 'ADMIN', isActive: true });
    await expect(
      createLoanerLoan(mocks.tx as never, { assetId: 5, technicianId: 1, createdBy: 1 }),
    ).rejects.toMatchObject({ status: 400, message: 'Only a TECHNICIAN can borrow a loaner asset' });
  });
});

// =============================================================================
// lib/loaner — returnLoanerLoan
// =============================================================================

describe('returnLoanerLoan', () => {
  it('returns a LOANED loan as RETURNED', async () => {
    mocks.tx.loanerLoan.findUnique.mockResolvedValue({ id: 7, status: 'LOANED' });
    mocks.tx.loanerLoan.update.mockResolvedValue({
      id: 7, status: 'RETURNED', returnedAt: new Date(),
      asset: { id: 5, assetTag: 'A-001', serialNumber: 'S1', model: 'M1', type: 'PRINTER' },
      technician: { id: 2, name: 'สมชาย', email: 't@x.com' },
    });

    const res = await returnLoanerLoan(mocks.tx as never, 7, { notes: 'คืนเรียบร้อย' });

    expect(mocks.tx.loanerLoan.update).toHaveBeenCalledTimes(1);
    const call = mocks.tx.loanerLoan.update.mock.calls[0][0];
    expect(call.where).toEqual({ id: 7 });
    expect(call.data).toMatchObject({ status: 'RETURNED', notes: 'คืนเรียบร้อย' });
    expect(call.data.returnedAt).toBeInstanceOf(Date);
    expect(call.include).toBeDefined();
    expect(res.loan.status).toBe('RETURNED');
  });

  it('rejects when loan not found', async () => {
    mocks.tx.loanerLoan.findUnique.mockResolvedValue(null);
    await expect(
      returnLoanerLoan(mocks.tx as never, 999, {}),
    ).rejects.toMatchObject({ status: 404, message: 'Loaner loan not found' });
  });

  it('rejects when already returned', async () => {
    mocks.tx.loanerLoan.findUnique.mockResolvedValue({ id: 7, status: 'RETURNED' });
    await expect(
      returnLoanerLoan(mocks.tx as never, 7, {}),
    ).rejects.toMatchObject({ status: 409, message: 'Only a loaned asset can be returned' });
  });
});

// =============================================================================
// API routes — POST /api/loaner-loans
// =============================================================================

describe('POST /api/loaner-loans', () => {
  it('creates a loan with loaner:manage', async () => {
    mocks.auth.mockResolvedValue({ user: ADMIN });
    mocks.db.loanerLoan.findUnique.mockResolvedValue(null);
    mocks.tx.asset.findUnique.mockResolvedValue({ id: 5, isActive: true });
    mocks.tx.user.findUnique.mockResolvedValue({ id: 2, role: 'TECHNICIAN', isActive: true });
    mocks.tx.loanerLoan.create.mockResolvedValue({ id: 7, status: 'LOANED' });

    const res = await createLoan(jsonReq({ assetId: 5, technicianId: 2, dueDate: '2026-12-31' }), ctx({}));
    expect(res.status).toBe(201);
  });

  it('returns 403 without loaner:manage', async () => {
    mocks.auth.mockResolvedValue({ user: NOPERM });
    const res = await createLoan(jsonReq({ assetId: 5, technicianId: 2 }), ctx({}));
    expect(res.status).toBe(403);
  });
});

// =============================================================================
// API routes — GET /api/loaner-loans
// =============================================================================

describe('GET /api/loaner-loans', () => {
  it('lists loans with pagination', async () => {
    mocks.auth.mockResolvedValue({ user: ADMIN });
    mocks.db.loanerLoan.findMany.mockResolvedValue([]);
    mocks.db.loanerLoan.count.mockResolvedValue(0);

    const res = await listLoans(new Request('http://x/api/loaner-loans?page=1&limit=25'), ctx({}));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.page).toBe(1);
    expect(body.limit).toBe(25);
  });
});

// =============================================================================
// API routes — PATCH /api/loaner-loans/[id]
// =============================================================================

describe('PATCH /api/loaner-loans/[id]', () => {
  it('updates a loan with loaner:manage', async () => {
    mocks.auth.mockResolvedValue({ user: ADMIN });
    mocks.db.loanerLoan.findUnique.mockResolvedValue({ id: 7 });
    mocks.db.loanerLoan.update.mockResolvedValue({ id: 7, status: 'OVERDUE' });

    const res = await patchLoan(jsonReq({ status: 'OVERDUE' }), ctx({ id: '7' }));
    expect(res.status).toBe(200);
  });

  it('returns 404 when loan not found', async () => {
    mocks.auth.mockResolvedValue({ user: ADMIN });
    mocks.db.loanerLoan.findUnique.mockResolvedValue(null);

    const res = await patchLoan(jsonReq({ status: 'OVERDUE' }), ctx({ id: '999' }));
    expect(res.status).toBe(404);
  });
});

// =============================================================================
// API routes — DELETE /api/loaner-loans/[id]
// =============================================================================

describe('DELETE /api/loaner-loans/[id]', () => {
  it('deletes a loan with loaner:manage', async () => {
    mocks.auth.mockResolvedValue({ user: ADMIN });
    mocks.db.loanerLoan.findUnique.mockResolvedValue({ id: 7, status: 'LOANED' });
    mocks.db.loanerLoan.delete.mockResolvedValue({ id: 7 });

    const res = await deleteLoan(jsonReq({}), ctx({ id: '7' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.deleted).toBe(true);
  });
});

// =============================================================================
// API routes — POST /api/loaner-loans/[id]/return
// =============================================================================

describe('POST /api/loaner-loans/[id]/return', () => {
  it('returns a loaned asset', async () => {
    mocks.auth.mockResolvedValue({ user: ADMIN });
    mocks.tx.loanerLoan.findUnique.mockResolvedValue({ id: 7, status: 'LOANED' });
    mocks.tx.loanerLoan.update.mockResolvedValue({ id: 7, status: 'RETURNED' });

    const res = await returnLoan(jsonReq({ notes: 'คืนแล้ว' }), ctx({ id: '7' }));
    expect(res.status).toBe(200);
  });

  it('returns 404 when loan not found', async () => {
    mocks.auth.mockResolvedValue({ user: ADMIN });
    mocks.tx.loanerLoan.findUnique.mockResolvedValue(null);

    const res = await returnLoan(jsonReq({}), ctx({ id: '999' }));
    expect(res.status).toBe(404);
  });
});
