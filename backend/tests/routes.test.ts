import { describe, it, expect, vi, beforeEach } from 'vitest';

// ─── Mocks ────────────────────────────────────────────────────────────────────
// Route handlers reach Postgres/MySQL through `@/lib/db` and NextAuth through
// `@/lib/auth`; both are replaced so the handlers can be exercised in isolation.
const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  db: {
    asset:          { findMany: vi.fn(), count: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    maintenanceLog: { findMany: vi.fn(), count: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn(), update: vi.fn(), create: vi.fn() },
    userPermission: { findMany: vi.fn(), create: vi.fn(), upsert: vi.fn(), delete: vi.fn(), createMany: vi.fn() },
    user:           { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    auditLog:       { create: vi.fn() },
  },
}));

vi.mock('@/lib/db', () => ({ db: mocks.db }));
vi.mock('@/lib/auth', () => ({ auth: mocks.auth }));

import { GET as listAssets }      from '@/app/api/assets/route';
import { GET as getAsset }        from '@/app/api/assets/[id]/route';
import { POST as claimMaintenance } from '@/app/api/maintenance/[id]/claim/route';
import { POST as grantPermission }  from '@/app/api/users/[id]/permissions/route';

const ADMIN = { id: '1', role: 'ADMIN', email: 'admin@example.com', permissions: [] };
const ctx = (params: Record<string, string>) => ({ params: Promise.resolve(params) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ user: ADMIN });
  mocks.db.auditLog.create.mockResolvedValue({});
});

describe('GET /api/assets — pagination hardening', () => {
  beforeEach(() => {
    mocks.db.asset.findMany.mockResolvedValue([]);
    mocks.db.asset.count.mockResolvedValue(0);
  });

  it('returns 200 with sane defaults when page/limit are garbage', async () => {
    const res = await listAssets(new Request('http://x/api/assets?page=abc&limit=-5'));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ page: 1, limit: 25, total: 0 });
  });

  it('caps limit at 100 and passes it to the query', async () => {
    const res = await listAssets(new Request('http://x/api/assets?limit=9999'));
    expect(res.status).toBe(200);
    expect((await res.json()).limit).toBe(100);
    expect(mocks.db.asset.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100 }),
    );
  });
});

describe('GET /api/assets/[id] — id validation', () => {
  it('returns 404 for a non-numeric id without querying the DB', async () => {
    const res = await getAsset(new Request('http://x/api/assets/abc'), ctx({ id: 'abc' }));
    expect(res.status).toBe(404);
    expect(mocks.db.asset.findUnique).not.toHaveBeenCalled();
  });

  it('returns the asset for a valid numeric id', async () => {
    mocks.db.asset.findUnique.mockResolvedValue({ id: 7, assetTag: 'A-7' });
    const res = await getAsset(new Request('http://x/api/assets/7'), ctx({ id: '7' }));
    expect(res.status).toBe(200);
    expect((await res.json()).assetTag).toBe('A-7');
    expect(mocks.db.asset.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 7 } }),
    );
  });
});

describe('POST /api/maintenance/[id]/claim', () => {
  it('returns 404 for a non-numeric id without mutating', async () => {
    const res = await claimMaintenance(
      new Request('http://x/api/maintenance/abc/claim', { method: 'POST' }),
      ctx({ id: 'abc' }),
    );
    expect(res.status).toBe(404);
    expect(mocks.db.maintenanceLog.updateMany).not.toHaveBeenCalled();
  });

  it('claims an OPEN job and returns the updated log', async () => {
    mocks.db.maintenanceLog.updateMany.mockResolvedValue({ count: 1 });
    mocks.db.maintenanceLog.findUnique.mockResolvedValue({ id: 5, status: 'IN_PROGRESS' });

    const res = await claimMaintenance(
      new Request('http://x/api/maintenance/5/claim', { method: 'POST' }),
      ctx({ id: '5' }),
    );
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe('IN_PROGRESS');
  });

  it('returns 409 when the job was already claimed', async () => {
    mocks.db.maintenanceLog.updateMany.mockResolvedValue({ count: 0 });
    const res = await claimMaintenance(
      new Request('http://x/api/maintenance/5/claim', { method: 'POST' }),
      ctx({ id: '5' }),
    );
    expect(res.status).toBe(409);
  });
});

describe('POST /api/users/[id]/permissions — schema', () => {
  it('rejects an unknown permission with 400', async () => {
    const res = await grantPermission(
      new Request('http://x/api/users/2/permissions', {
        method: 'POST',
        body: JSON.stringify({ permission: 'user:manage' }),
      }),
      ctx({ id: '2' }),
    );
    expect(res.status).toBe(400);
    expect(mocks.db.userPermission.create).not.toHaveBeenCalled();
  });

  it('grants a known permission', async () => {
    mocks.db.user.findUnique.mockResolvedValue({ id: 2, role: 'TECHNICIAN' });
    mocks.db.userPermission.upsert.mockResolvedValue({ permission: 'asset:edit' });

    const res = await grantPermission(
      new Request('http://x/api/users/2/permissions', {
        method: 'POST',
        body: JSON.stringify({ permission: 'asset:edit' }),
      }),
      ctx({ id: '2' }),
    );
    expect(res.status).toBe(201);
    expect((await res.json()).permission).toBe('asset:edit');
  });
});
