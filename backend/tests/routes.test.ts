import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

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
    auditLog:       { create: vi.fn(), findMany: vi.fn() },
    maintenanceImage: { create: vi.fn(), deleteMany: vi.fn() },
  },
}));

vi.mock('@/lib/db', () => ({ db: mocks.db }));
vi.mock('@/lib/auth', () => ({ auth: mocks.auth }));

import { GET as listAssets }      from '@/app/api/assets/route';
import { GET as getAsset }        from '@/app/api/assets/[id]/route';
import { POST as claimMaintenance } from '@/app/api/maintenance/[id]/claim/route';
import { POST as grantPermission }  from '@/app/api/users/[id]/permissions/route';
import { POST as register }        from '@/app/api/auth/register/route';
import { POST as createMaintenance } from '@/app/api/maintenance/route';
import { PATCH as patchMaintenance } from '@/app/api/maintenance/[id]/route';
import { POST as completeMaintenance } from '@/app/api/maintenance/[id]/complete/route';
import { GET as maintenanceHistory } from '@/app/api/maintenance/[id]/history/route';
import {
  POST as addMaintenanceImage,
  DELETE as deleteMaintenanceImage,
} from '@/app/api/maintenance/[id]/images/route';

const ADMIN = { id: '1', role: 'ADMIN', email: 'admin@example.com', permissions: [] };
const ctx = (params: Record<string, string>) => ({ params: Promise.resolve(params) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ user: ADMIN });
  mocks.db.auditLog.create.mockResolvedValue({});
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('POST /api/auth/register', () => {
  const request = (body: unknown) => new Request('http://x/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

  it('returns 403 and does not create a user unless explicitly enabled', async () => {
    vi.stubEnv('ALLOW_SELF_REGISTER', undefined);

    const res = await register(request({ email: 'tech@example.com', password: 'secret12' }));

    expect(res.status).toBe(403);
    expect(mocks.db.user.create).not.toHaveBeenCalled();
  });

  it('returns 403 when self-registration is explicitly false', async () => {
    vi.stubEnv('ALLOW_SELF_REGISTER', 'false');

    const res = await register(request({ email: 'tech@example.com', password: 'secret12' }));

    expect(res.status).toBe(403);
    expect(mocks.db.user.create).not.toHaveBeenCalled();
  });

  it('returns 400 for invalid input when self-registration is enabled', async () => {
    vi.stubEnv('ALLOW_SELF_REGISTER', 'true');

    const res = await register(request({ email: 'invalid', password: 'short' }));

    expect(res.status).toBe(400);
    expect(mocks.db.user.create).not.toHaveBeenCalled();
  });

  it('creates a technician when self-registration is explicitly enabled', async () => {
    vi.stubEnv('ALLOW_SELF_REGISTER', 'true');
    mocks.db.user.create.mockResolvedValue({ id: 21, email: 'tech@example.com', role: 'TECHNICIAN' });
    mocks.db.userPermission.createMany.mockResolvedValue({ count: 3 });

    const res = await register(request({ email: 'tech@example.com', password: 'secret12' }));

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: 21, email: 'tech@example.com', role: 'TECHNICIAN' });
    expect(mocks.db.user.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ email: 'tech@example.com', role: 'TECHNICIAN' }),
    }));
    expect(mocks.db.userPermission.createMany).toHaveBeenCalledOnce();
    expect(mocks.db.auditLog.create).toHaveBeenCalledOnce();
  });
});

describe('GET /api/maintenance/[id]/history', () => {
  it('returns 401 when unauthenticated', async () => {
    mocks.auth.mockResolvedValue(null);
    const res = await maintenanceHistory(
      new Request('http://x/api/maintenance/5/history'),
      ctx({ id: '5' }),
    );
    expect(res.status).toBe(401);
  });

  it('returns 404 for an invalid maintenance id', async () => {
    const res = await maintenanceHistory(
      new Request('http://x/api/maintenance/nope/history'),
      ctx({ id: 'nope' }),
    );
    expect(res.status).toBe(404);
    expect(mocks.db.auditLog.findMany).not.toHaveBeenCalled();
  });

  it('returns audit entries chronologically for an existing ticket', async () => {
    mocks.db.maintenanceLog.findUnique.mockResolvedValue({ id: 5 });
    mocks.db.auditLog.findMany.mockResolvedValue([{ id: 1, action: 'maintenance.create' }]);

    const res = await maintenanceHistory(
      new Request('http://x/api/maintenance/5/history'),
      ctx({ id: '5' }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ items: [{ action: 'maintenance.create' }] });
    expect(mocks.db.auditLog.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { targetType: 'MaintenanceLog', targetId: 5 },
      orderBy: { createdAt: 'asc' },
    }));
  });
});

describe('POST/DELETE /api/maintenance/[id]/images', () => {
  const pngDataUrl = `data:image/png;base64,${Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]).toString('base64')}`;

  it('requires authentication and maintenance:edit to add an image', async () => {
    mocks.auth.mockResolvedValue(null);
    const unauthenticated = await addMaintenanceImage(
      new Request('http://x/api/maintenance/5/images', {
        method: 'POST', body: JSON.stringify({ imageData: pngDataUrl }),
      }),
      ctx({ id: '5' }),
    );
    expect(unauthenticated.status).toBe(401);

    mocks.auth.mockResolvedValue({ user: { ...ADMIN, role: 'TECHNICIAN', permissions: [] } });
    const forbidden = await addMaintenanceImage(
      new Request('http://x/api/maintenance/5/images', {
        method: 'POST', body: JSON.stringify({ imageData: pngDataUrl }),
      }),
      ctx({ id: '5' }),
    );
    expect(forbidden.status).toBe(403);
    expect(mocks.db.maintenanceImage.create).not.toHaveBeenCalled();
  });

  it('rejects unsupported image data with 400', async () => {
    const res = await addMaintenanceImage(
      new Request('http://x/api/maintenance/5/images', {
        method: 'POST', body: JSON.stringify({ imageData: 'data:image/gif;base64,R0lGODlh' }),
      }),
      ctx({ id: '5' }),
    );
    expect(res.status).toBe(400);
    expect(mocks.db.maintenanceImage.create).not.toHaveBeenCalled();
  });

  it('rejects image payloads larger than 5 MB', async () => {
    const oversizedDataUrl = `data:image/png;base64,${Buffer.alloc(5 * 1024 * 1024 + 1).toString('base64')}`;
    const res = await addMaintenanceImage(
      new Request('http://x/api/maintenance/5/images', {
        method: 'POST', body: JSON.stringify({ imageData: oversizedDataUrl }),
      }),
      ctx({ id: '5' }),
    );
    expect(res.status).toBe(400);
    expect(mocks.db.maintenanceImage.create).not.toHaveBeenCalled();
  });

  it('stores a valid PNG upload and writes audit', async () => {
    mocks.db.maintenanceLog.findUnique.mockResolvedValue({ id: 5 });
    mocks.db.maintenanceImage.create.mockResolvedValue({
      id: 8, maintenanceId: 5, url: pngDataUrl, caption: 'ก่อนซ่อม',
    });

    const res = await addMaintenanceImage(
      new Request('http://x/api/maintenance/5/images', {
        method: 'POST', body: JSON.stringify({ imageData: pngDataUrl, caption: 'ก่อนซ่อม' }),
      }),
      ctx({ id: '5' }),
    );

    expect(res.status).toBe(201);
    expect((await res.json()).caption).toBe('ก่อนซ่อม');
    expect(mocks.db.maintenanceImage.create).toHaveBeenCalledOnce();
    expect(mocks.db.auditLog.create).toHaveBeenCalledOnce();
  });

  it('validates imageId before deleting and deletes only within the ticket', async () => {
    mocks.auth.mockResolvedValue(null);
    const unauthenticated = await deleteMaintenanceImage(
      new Request('http://x/api/maintenance/5/images?imageId=8', { method: 'DELETE' }),
      ctx({ id: '5' }),
    );
    expect(unauthenticated.status).toBe(401);

    mocks.auth.mockResolvedValue({ user: { ...ADMIN, role: 'TECHNICIAN', permissions: [] } });
    const forbidden = await deleteMaintenanceImage(
      new Request('http://x/api/maintenance/5/images?imageId=8', { method: 'DELETE' }),
      ctx({ id: '5' }),
    );
    expect(forbidden.status).toBe(403);

    mocks.auth.mockResolvedValue({ user: ADMIN });
    const invalid = await deleteMaintenanceImage(
      new Request('http://x/api/maintenance/5/images?imageId=bad', { method: 'DELETE' }),
      ctx({ id: '5' }),
    );
    expect(invalid.status).toBe(400);

    mocks.db.maintenanceImage.deleteMany.mockResolvedValue({ count: 1 });
    const res = await deleteMaintenanceImage(
      new Request('http://x/api/maintenance/5/images?imageId=8', { method: 'DELETE' }),
      ctx({ id: '5' }),
    );
    expect(res.status).toBe(200);
    expect(mocks.db.maintenanceImage.deleteMany).toHaveBeenCalledWith({
      where: { id: 8, maintenanceId: 5 },
    });
  });
});

describe('Maintenance requester and cost fields', () => {
  it('creates a maintenance log with requester details', async () => {
    mocks.db.maintenanceLog.create.mockResolvedValue({
      id: 33, requesterName: 'คุณสมชาย', requesterContact: '02-1234567',
    });

    const res = await createMaintenance(new Request('http://x/api/maintenance', {
      method: 'POST',
      body: JSON.stringify({
        assetId: 7,
        issueDetails: 'เครื่องเปิดไม่ติด',
        requesterName: 'คุณสมชาย',
        requesterContact: '02-1234567',
      }),
    }));

    expect(res.status).toBe(201);
    expect(mocks.db.maintenanceLog.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        requesterName: 'คุณสมชาย',
        requesterContact: '02-1234567',
      }),
    }));
  });

  it('rejects invalid cost on PATCH and only allows cost edits after completion', async () => {
    mocks.db.maintenanceLog.findUnique.mockResolvedValue({ id: 6, status: 'COMPLETED', cost: null });
    const invalid = await patchMaintenance(
      new Request('http://x/api/maintenance/6', {
        method: 'PATCH', body: JSON.stringify({ cost: -1 }),
      }),
      ctx({ id: '6' }),
    );
    expect(invalid.status).toBe(400);

    mocks.db.maintenanceLog.findUnique.mockResolvedValue({ id: 6, status: 'IN_PROGRESS', cost: null });
    const premature = await patchMaintenance(
      new Request('http://x/api/maintenance/6', {
        method: 'PATCH', body: JSON.stringify({ cost: 120.5 }),
      }),
      ctx({ id: '6' }),
    );
    expect(premature.status).toBe(409);
    expect(mocks.db.maintenanceLog.update).not.toHaveBeenCalled();
  });

  it('requires authentication and maintenance:edit for PATCH', async () => {
    mocks.auth.mockResolvedValue(null);
    const unauthenticated = await patchMaintenance(
      new Request('http://x/api/maintenance/6', { method: 'PATCH', body: '{}' }),
      ctx({ id: '6' }),
    );
    expect(unauthenticated.status).toBe(401);

    mocks.auth.mockResolvedValue({ user: { ...ADMIN, role: 'TECHNICIAN', permissions: [] } });
    const forbidden = await patchMaintenance(
      new Request('http://x/api/maintenance/6', { method: 'PATCH', body: '{}' }),
      ctx({ id: '6' }),
    );
    expect(forbidden.status).toBe(403);
  });

  it('allows an authorized edit to set a completed ticket cost', async () => {
    mocks.db.maintenanceLog.findUnique.mockResolvedValue({ id: 6, status: 'COMPLETED', cost: null });
    mocks.db.maintenanceLog.update.mockResolvedValue({ id: 6, status: 'COMPLETED', cost: '120.50' });

    const res = await patchMaintenance(
      new Request('http://x/api/maintenance/6', {
        method: 'PATCH', body: JSON.stringify({ cost: 120.5 }),
      }),
      ctx({ id: '6' }),
    );

    expect(res.status).toBe(200);
    expect(mocks.db.maintenanceLog.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ cost: 120.5 }),
    }));
  });

  it('requires maintenance:edit when cost is supplied during completion', async () => {
    mocks.auth.mockResolvedValue({
      user: { ...ADMIN, role: 'TECHNICIAN', permissions: ['maintenance:complete'] },
    });

    const res = await completeMaintenance(
      new Request('http://x/api/maintenance/6/complete', {
        method: 'POST', body: JSON.stringify({ repairDetails: 'เปลี่ยนสายไฟ', cost: 120.5 }),
      }),
      ctx({ id: '6' }),
    );

    expect(res.status).toBe(403);
    expect(mocks.db.maintenanceLog.updateMany).not.toHaveBeenCalled();
  });

  it('stores the cost when an administrator completes the ticket', async () => {
    mocks.db.maintenanceLog.updateMany.mockResolvedValue({ count: 1 });
    mocks.db.maintenanceLog.findUnique.mockResolvedValue({
      id: 6, status: 'COMPLETED', repairDetails: 'เปลี่ยนชุดฟิวเซอร์', cost: '120.50',
    });

    const res = await completeMaintenance(
      new Request('http://x/api/maintenance/6/complete', {
        method: 'POST', body: JSON.stringify({ repairDetails: 'เปลี่ยนชุดฟิวเซอร์', cost: 120.5 }),
      }),
      ctx({ id: '6' }),
    );

    expect(res.status).toBe(200);
    expect(mocks.db.maintenanceLog.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ cost: 120.5, status: 'COMPLETED' }),
    }));
  });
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
