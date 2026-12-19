import { describe, it, expect, vi, beforeEach } from 'vitest';

// ─── Mocks ────────────────────────────────────────────────────────────────────
// Rate handlers reach MySQL through `@/lib/db` and NextAuth through
// `@/lib/auth`; both are replaced so the handlers can be exercised in isolation.
const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  db: {
    contract:     { findUnique: vi.fn() },
    contractRate: {
      findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(),
    },
    auditLog:     { create: vi.fn() },
  },
}));

vi.mock('@/lib/db', () => ({ db: mocks.db }));
vi.mock('@/lib/auth', () => ({ auth: mocks.auth }));

import { GET as listRates, POST as createRate } from '@/app/api/contracts/[id]/rates/route';
import { DELETE as deleteRate } from '@/app/api/contracts/[id]/rates/[rateId]/route';

const ADMIN = { id: '1', role: 'ADMIN', email: 'admin@example.com', permissions: [] };
const ctx = (params: Record<string, string>) => ({ params: Promise.resolve(params) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ user: ADMIN });
  mocks.db.auditLog.create.mockResolvedValue({});
});

describe('GET /api/contracts/[id]/rates', () => {
  it('returns 401 when unauthenticated', async () => {
    mocks.auth.mockResolvedValue(null);
    const res = await listRates(
      new Request('http://x/api/contracts/1/rates'),
      ctx({ id: '1' }),
    );
    expect(res.status).toBe(401);
  });
});

describe('POST /api/contracts/[id]/rates', () => {
  const request = (body: unknown) => new Request('http://x/api/contracts/1/rates', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

  it('returns 403 when the technician lacks customer:manage', async () => {
    mocks.auth.mockResolvedValue({ user: { ...ADMIN, role: 'TECHNICIAN', permissions: [] } });

    const res = await createRate(
      request({ pricePerPageBw: 1, pricePerPageColor: 2, effectiveFrom: '2026-01-01' }),
      ctx({ id: '1' }),
    );

    expect(res.status).toBe(403);
    expect(mocks.db.contractRate.create).not.toHaveBeenCalled();
  });

  it('returns 400 for an invalid body (negative price)', async () => {
    mocks.db.contract.findUnique.mockResolvedValue({ id: 1 });

    const res = await createRate(
      request({ pricePerPageBw: -1, pricePerPageColor: 2, effectiveFrom: '2026-01-01' }),
      ctx({ id: '1' }),
    );

    expect(res.status).toBe(400);
    expect(mocks.db.contractRate.create).not.toHaveBeenCalled();
  });

  it('returns 409 when the period overlaps an existing rate', async () => {
    mocks.db.contract.findUnique.mockResolvedValue({ id: 1 });
    mocks.db.contractRate.findMany.mockResolvedValue([
      {
        id: 9, contractId: 1,
        effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
        effectiveTo:   new Date('2026-06-30T00:00:00.000Z'),
      },
    ]);

    const res = await createRate(
      request({ pricePerPageBw: 1, pricePerPageColor: 2, effectiveFrom: '2026-03-01', effectiveTo: '2026-09-01' }),
      ctx({ id: '1' }),
    );

    expect(res.status).toBe(409);
    expect(mocks.db.contractRate.create).not.toHaveBeenCalled();
  });

  it('creates a rate and writes an audit entry', async () => {
    mocks.db.contract.findUnique.mockResolvedValue({ id: 1 });
    mocks.db.contractRate.findMany.mockResolvedValue([]);
    mocks.db.contractRate.create.mockResolvedValue({
      id: 10, contractId: 1, pricePerPageBw: '1.5000', pricePerPageColor: '2.5000',
    });

    const res = await createRate(
      request({ pricePerPageBw: 1.5, pricePerPageColor: 2.5, effectiveFrom: '2026-01-01' }),
      ctx({ id: '1' }),
    );

    expect(res.status).toBe(201);
    expect((await res.json()).id).toBe(10);
    expect(mocks.db.contractRate.create).toHaveBeenCalledOnce();
    expect(mocks.db.auditLog.create).toHaveBeenCalledOnce();
  });
});

describe('DELETE /api/contracts/[id]/rates/[rateId]', () => {
  it('returns 404 when the rate does not exist', async () => {
    mocks.db.contractRate.findFirst.mockResolvedValue(null);

    const res = await deleteRate(
      new Request('http://x/api/contracts/1/rates/99', { method: 'DELETE' }),
      ctx({ id: '1', rateId: '99' }),
    );

    expect(res.status).toBe(404);
    expect(mocks.db.contractRate.delete).not.toHaveBeenCalled();
  });
});
