import { describe, it, expect, vi, beforeEach } from 'vitest';

// Drive the bearer-token path without a real DB / NextAuth.
const { authMock, findUniqueMock, updateMock } = vi.hoisted(() => ({
  authMock: vi.fn(),
  findUniqueMock: vi.fn(),
  // mimics prisma's returned promise needing `.catch`
  updateMock: vi.fn(() => ({ catch: vi.fn() })),
}));

vi.mock('@/lib/auth', () => ({ auth: authMock }));
vi.mock('@/lib/db', () => ({
  db: { apiToken: { findUnique: findUniqueMock, update: updateMock } },
}));

import { requireApiAuth, requireApiAdmin, requireApiPermission } from '@/lib/apiAuth';
import { hashApiToken } from '@/lib/apiToken';

function bearer(token: string) {
  return new Request('http://localhost:3001/api/assets', {
    headers: { authorization: `Bearer ${token}` },
  });
}

const baseToken = {
  id: 1,
  userId: 7,
  isActive: true,
  expiresAt: null as Date | null,
  user: {
    id: 7,
    role: 'TECHNICIAN',
    email: 'tech@demo.com',
    isActive: true,
    permissions: [{ permission: 'maintenance:claim' }, { permission: 'asset:approve' }],
  },
};

beforeEach(() => {
  authMock.mockReset();
  findUniqueMock.mockReset();
  updateMock.mockClear();
  findUniqueMock.mockResolvedValue(baseToken);
});

describe('bearer token auth', () => {
  it('resolves the token owner and looks up by its SHA-256 hash', async () => {
    const res = await requireApiAuth(bearer('tec_raw'));
    expect(findUniqueMock).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tokenHash: hashApiToken('tec_raw') } }),
    );
    expect(res.user).toEqual({
      id: '7',
      role: 'TECHNICIAN',
      email: 'tech@demo.com',
      permissions: ['maintenance:claim', 'asset:approve'],
    });
    expect(updateMock).toHaveBeenCalled(); // lastUsedAt tracking
  });

  it('gives an ADMIN token the full permission set', async () => {
    findUniqueMock.mockResolvedValue({
      ...baseToken,
      user: { ...baseToken.user, role: 'ADMIN', permissions: [] },
    });
    const res = await requireApiAuth(bearer('tec_admin'));
    expect(res.user.permissions).toContain('user:manage');
    expect(res.user.permissions).toContain('stock:manage');
    expect(res.user.permissions).toHaveLength(12);
  });

  it('rejects an unknown token with 401', async () => {
    findUniqueMock.mockResolvedValue(null);
    await expect(requireApiAuth(bearer('tec_nope'))).rejects.toMatchObject({ status: 401 });
  });

  it('rejects a revoked token (isActive=false) with 401', async () => {
    findUniqueMock.mockResolvedValue({ ...baseToken, isActive: false });
    await expect(requireApiAuth(bearer('tec_revoked'))).rejects.toMatchObject({ status: 401 });
  });

  it('rejects an expired token with 401', async () => {
    findUniqueMock.mockResolvedValue({ ...baseToken, expiresAt: new Date(Date.now() - 1000) });
    await expect(requireApiAuth(bearer('tec_old'))).rejects.toMatchObject({ status: 401 });
  });

  it('rejects a token owned by an inactive user with 401', async () => {
    findUniqueMock.mockResolvedValue({ ...baseToken, user: { ...baseToken.user, isActive: false } });
    await expect(requireApiAuth(bearer('tec_x'))).rejects.toMatchObject({ status: 401 });
  });

  it('does NOT fall back to a cookie session when the bearer token is invalid', async () => {
    findUniqueMock.mockResolvedValue(null);
    authMock.mockResolvedValue({ user: { id: '2', role: 'ADMIN', email: 'a@b.com', permissions: [] } });
    await expect(requireApiAuth(bearer('tec_bad'))).rejects.toMatchObject({ status: 401 });
    expect(authMock).not.toHaveBeenCalled();
  });

  it('enforces permissions for token users', async () => {
    await expect(requireApiPermission('asset:approve', bearer('tec_raw'))).resolves.toBeTruthy();
    await expect(requireApiPermission('user:manage', bearer('tec_raw'))).rejects.toMatchObject({ status: 403 });
  });

  it('enforces admin-only routes for a technician token', async () => {
    await expect(requireApiAdmin(bearer('tec_raw'))).rejects.toMatchObject({ status: 403 });
  });

  it('falls back to the cookie session when no bearer header is present', async () => {
    authMock.mockResolvedValue({
      user: { id: '2', role: 'ADMIN', email: 'admin@demo.com', permissions: [] },
    });
    const req = new Request('http://localhost:3001/api/assets');
    const res = await requireApiAuth(req);
    expect(res.user.role).toBe('ADMIN');
    expect(findUniqueMock).not.toHaveBeenCalled();
  });
});
