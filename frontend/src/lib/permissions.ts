import type { Permission, Role, SessionUser } from './types';

type UserLike = Pick<SessionUser, 'role' | 'permissions'> | null | undefined;

/** มี permission ที่ระบุหรือไม่ (ADMIN ผ่านทุก permission — ตรงกับ backend rbac) */
export function has(user: UserLike, permission: Permission | string): boolean {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  return Array.isArray(user.permissions) && user.permissions.includes(permission);
}

/** มี role ที่ระบุหรือไม่ */
export function hasRole(user: UserLike, role: Role): boolean {
  return user?.role === role;
}

/** เป็น ADMIN หรือไม่ */
export function isAdmin(user: UserLike): boolean {
  return user?.role === 'ADMIN';
}
