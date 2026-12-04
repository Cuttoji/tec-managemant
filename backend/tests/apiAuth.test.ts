import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock NextAuth's `auth()` so we can drive sessions without a real request.
const { authMock } = vi.hoisted(() => ({ authMock: vi.fn() }));
vi.mock('@/lib/auth', () => ({ auth: authMock }));

import { requireApiAuth, requireApiAdmin, requireApiPermission } from '@/lib/apiAuth';

const technician = {
  id: '1',
  role: 'TECHNICIAN',
  email: 'tech@demo.com',
  permissions: ['maintenance:claim'],
};
const admin = { id: '2', role: 'ADMIN', email: 'admin@demo.com', permissions: [] };

beforeEach(() => authMock.mockReset());

describe('requireApiAuth', () => {
  it('throws 401 when there is no session', async () => {
    authMock.mockResolvedValue(null);
    await expect(requireApiAuth()).rejects.toMatchObject({ status: 401 });
  });

  it('returns the user when a session exists', async () => {
    authMock.mockResolvedValue({ user: technician });
    await expect(requireApiAuth()).resolves.toEqual({ user: technician });
  });
});

describe('requireApiAdmin', () => {
  it('rejects a TECHNICIAN with 403', async () => {
    authMock.mockResolvedValue({ user: technician });
    await expect(requireApiAdmin()).rejects.toMatchObject({ status: 403 });
  });

  it('allows an ADMIN', async () => {
    authMock.mockResolvedValue({ user: admin });
    await expect(requireApiAdmin()).resolves.toEqual({ user: admin });
  });
});

describe('requireApiPermission', () => {
  it('lets an ADMIN bypass the permission list', async () => {
    authMock.mockResolvedValue({ user: admin });
    await expect(requireApiPermission('import:run')).resolves.toEqual({ user: admin });
  });

  it('rejects a TECHNICIAN without the permission (403)', async () => {
    authMock.mockResolvedValue({ user: technician });
    await expect(requireApiPermission('asset:approve')).rejects.toMatchObject({ status: 403 });
  });

  it('allows a TECHNICIAN holding the permission', async () => {
    authMock.mockResolvedValue({ user: technician });
    await expect(requireApiPermission('maintenance:claim')).resolves.toEqual({ user: technician });
  });

  it('throws 401 when there is no session', async () => {
    authMock.mockResolvedValue(null);
    await expect(requireApiPermission('asset:approve')).rejects.toMatchObject({ status: 401 });
  });
});
