/**
 * apiAuth.ts — helpers for securing Next.js API Route handlers
 *
 * Auth precedence:
 *   1. `Authorization: Bearer <token>` — machine-to-machine API token
 *   2. NextAuth cookie session
 *
 * Usage:
 *   const { user } = await requireApiAuth(request);
 *   const { user } = await requireApiAdmin(request);
 */
import { auth } from '@/lib/auth';
import { hashApiToken } from '@/lib/apiToken';
import { permissionsForRole } from '@/lib/rbac';

export interface ApiUser {
  id: string;
  role: string;
  email: string;
  permissions: string[];
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function getSessionUser(): Promise<ApiUser | null> {
  const session = await auth();
  return (session?.user as ApiUser) ?? null;
}

/**
 * Resolve the user behind an API token on the `Authorization` header.
 * Returns null when no bearer header is present; throws 401 for a token that
 * exists but is invalid/expired (so a bad token never falls back to a session).
 */
async function getUserFromBearer(req?: Request): Promise<ApiUser | null> {
  const header = req?.headers.get('authorization');
  if (!header) return null;

  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) return null;
  const raw = match[1].trim();

  const { db } = await import('@/lib/db');
  const token = await db.apiToken.findUnique({
    where: { tokenHash: hashApiToken(raw) },
    include: {
      user: { include: { permissions: { select: { permission: true } } } },
    },
  });

  if (!token || !token.isActive) throw new ApiError(401, 'Invalid API token');
  if (token.expiresAt && token.expiresAt < new Date()) {
    throw new ApiError(401, 'API token expired');
  }
  if (!token.user || !token.user.isActive) throw new ApiError(401, 'Invalid API token');

  // Best-effort usage tracking — never block the request.
  db.apiToken
    .update({ where: { id: token.id }, data: { lastUsedAt: new Date() } })
    .catch(() => {});

  const u = token.user;
  const permissions =
    u.role === 'ADMIN'
      ? permissionsForRole('ADMIN')
      : u.permissions.map((p) => p.permission);

  return { id: String(u.id), role: u.role, email: u.email, permissions };
}

async function getApiUser(req?: Request): Promise<ApiUser | null> {
  const viaToken = await getUserFromBearer(req);
  if (viaToken) return viaToken;
  return getSessionUser();
}

export async function requireApiAuth(req?: Request): Promise<{ user: ApiUser }> {
  const user = await getApiUser(req);
  if (!user) throw new ApiError(401, 'Unauthorized');
  return { user };
}

export async function requireApiAdmin(req?: Request): Promise<{ user: ApiUser }> {
  const { user } = await requireApiAuth(req);
  if (user.role !== 'ADMIN') throw new ApiError(403, 'Forbidden');
  return { user };
}

export async function requireApiPermission(
  permission: string,
  req?: Request,
): Promise<{ user: ApiUser }> {
  const { user } = await requireApiAuth(req);
  if (user.role === 'ADMIN') return { user };
  if (!user.permissions?.includes(permission)) {
    throw new ApiError(403, `Permission denied: ${permission}`);
  }
  return { user };
}
