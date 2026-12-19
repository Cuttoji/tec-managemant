import { describe, it, expect, vi, beforeEach } from 'vitest';

// ─── Mocks ────────────────────────────────────────────────────────────────────
const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  db: {
    asset:          { findUnique: vi.fn() },
    pageCounterLog: {
      findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(),
    },
    auditLog:       { create: vi.fn() },
  },
}));

vi.mock('@/lib/db', () => ({ db: mocks.db }));
vi.mock('@/lib/auth', () => ({ auth: mocks.auth }));

import { POST as createCounter } from '@/app/api/assets/[id]/page-counters/route';
import {
  PATCH as patchCounter,
  DELETE as deleteCounter,
} from '@/app/api/assets/[id]/page-counters/[counterId]/route';
import { normalizePageCounterSplit } from '@/lib/pageCounter';

const ADMIN   = { id: '1', role: 'ADMIN', email: 'a@example.com', permissions: [] };
const TECH    = { id: '2', role: 'TECHNICIAN', email: 't@example.com', permissions: ['maintenance:complete'] };
const ctx = (params: Record<string, string>) => ({ params: Promise.resolve(params) });

const jsonReq = (body: unknown, method = 'POST') => new Request('http://x', {
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ user: ADMIN });
  mocks.db.asset.findUnique.mockResolvedValue({ id: 1 });
  mocks.db.auditLog.create.mockResolvedValue({});
});

describe('normalizePageCounterSplit', () => {
  it('treats a total-only reading as all black/white', () => {
    expect(normalizePageCounterSplit(1000)).toEqual({ totalBw: 1000, totalColor: 0 });
  });

  it('derives black/white from total minus colour', () => {
    expect(normalizePageCounterSplit(1000, undefined, 300)).toEqual({ totalBw: 700, totalColor: 300 });
  });

  it('throws when the split does not add up to the total', () => {
    expect(() => normalizePageCounterSplit(1000, 500, 400)).toThrow();
  });
});

describe('POST /api/assets/[id]/page-counters', () => {
  it('returns 401 when unauthenticated', async () => {
    mocks.auth.mockResolvedValue(null);
    const res = await createCounter(jsonReq({ total: 100 }), ctx({ id: '1' }));
    expect(res.status).toBe(401);
  });

  it('returns 403 when a technician lacks maintenance:complete', async () => {
    mocks.auth.mockResolvedValue({ user: { ...TECH, permissions: [] } });
    const res = await createCounter(jsonReq({ total: 100 }), ctx({ id: '1' }));
    expect(res.status).toBe(403);
    expect(mocks.db.pageCounterLog.create).not.toHaveBeenCalled();
  });

  it('returns 400 when the total is lower than the latest reading', async () => {
    mocks.auth.mockResolvedValue({ user: TECH });
    mocks.db.pageCounterLog.findFirst.mockResolvedValue({ total: 500, totalBw: 400, totalColor: 100 });
    const res = await createCounter(jsonReq({ total: 100 }), ctx({ id: '1' }));
    expect(res.status).toBe(400);
    expect(mocks.db.pageCounterLog.create).not.toHaveBeenCalled();
  });

  it('creates a MANUAL counter with a normalised split', async () => {
    mocks.auth.mockResolvedValue({ user: TECH });
    mocks.db.pageCounterLog.findFirst.mockResolvedValue(null);
    mocks.db.pageCounterLog.create.mockResolvedValue({ id: 7, total: 1000, totalBw: 700, totalColor: 300 });

    const res = await createCounter(jsonReq({ total: 1000, totalColor: 300 }), ctx({ id: '1' }));

    expect(res.status).toBe(201);
    const data = mocks.db.pageCounterLog.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ assetId: 1, total: 1000, totalBw: 700, totalColor: 300, source: 'MANUAL' });
  });

  it('blocks a technician from a backdated entry', async () => {
    mocks.auth.mockResolvedValue({ user: TECH });
    const res = await createCounter(
      jsonReq({ total: 100, recordedAt: '2020-01-01' }),
      ctx({ id: '1' }),
    );
    expect(res.status).toBe(403);
    expect(mocks.db.pageCounterLog.create).not.toHaveBeenCalled();
  });

  it('allows an admin to insert a backdated entry and writes an audit entry', async () => {
    mocks.auth.mockResolvedValue({ user: ADMIN });
    mocks.db.pageCounterLog.create.mockResolvedValue({ id: 9, total: 100 });

    const res = await createCounter(
      jsonReq({ total: 100, recordedAt: '2020-01-01' }),
      ctx({ id: '1' }),
    );

    expect(res.status).toBe(201);
    expect(mocks.db.auditLog.create).toHaveBeenCalledOnce();
  });
});

describe('PATCH /api/assets/[id]/page-counters/[counterId]', () => {
  it('returns 403 for a technician (admin-only correction)', async () => {
    mocks.auth.mockResolvedValue({ user: TECH });
    const res = await patchCounter(jsonReq({ total: 200 }, 'PATCH'), ctx({ id: '1', counterId: '5' }));
    expect(res.status).toBe(403);
  });

  it('returns 404 when the counter does not exist', async () => {
    mocks.db.pageCounterLog.findFirst.mockResolvedValue(null);
    const res = await patchCounter(jsonReq({ total: 200 }, 'PATCH'), ctx({ id: '1', counterId: '5' }));
    expect(res.status).toBe(404);
  });

  it('updates the counter and writes an audit entry', async () => {
    mocks.db.pageCounterLog.findFirst.mockResolvedValue({ id: 5, total: 100, totalBw: 100, totalColor: 0 });
    mocks.db.pageCounterLog.update.mockResolvedValue({ id: 5, total: 200, totalBw: 200, totalColor: 0 });

    const res = await patchCounter(jsonReq({ total: 200 }, 'PATCH'), ctx({ id: '1', counterId: '5' }));

    expect(res.status).toBe(200);
    expect(mocks.db.pageCounterLog.update).toHaveBeenCalledOnce();
    expect(mocks.db.auditLog.create).toHaveBeenCalledOnce();
  });
});

describe('DELETE /api/assets/[id]/page-counters/[counterId]', () => {
  it('returns 404 when the counter does not exist', async () => {
    mocks.db.pageCounterLog.findFirst.mockResolvedValue(null);
    const res = await deleteCounter(new Request('http://x', { method: 'DELETE' }), ctx({ id: '1', counterId: '5' }));
    expect(res.status).toBe(404);
    expect(mocks.db.pageCounterLog.delete).not.toHaveBeenCalled();
  });

  it('deletes the counter and writes an audit entry', async () => {
    mocks.db.pageCounterLog.findFirst.mockResolvedValue({ id: 5, total: 100 });
    mocks.db.pageCounterLog.delete.mockResolvedValue({ id: 5 });

    const res = await deleteCounter(new Request('http://x', { method: 'DELETE' }), ctx({ id: '1', counterId: '5' }));

    expect(res.status).toBe(200);
    expect(mocks.db.pageCounterLog.delete).toHaveBeenCalledOnce();
    expect(mocks.db.auditLog.create).toHaveBeenCalledOnce();
  });
});
