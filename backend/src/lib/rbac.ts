// Prisma `Role` type unavailable in this build — declare local Role union
export type Role = 'ADMIN' | 'TECHNICIAN';

// ─── Permission registry ──────────────────────────────────────────────────────

export type Permission =
  | 'maintenance:claim'
  | 'maintenance:complete'
  | 'maintenance:edit'
  | 'asset:edit'
  | 'asset:approve'
  | 'asset:retire'
  | 'location:manage'
  | 'user:manage'
  | 'customer:manage'
  | 'import:run'
  | 'stock:view'
  | 'stock:manage'
  | 'loaner:manage'
  | 'customer:view';

const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  ADMIN: [
    'maintenance:claim',
    'maintenance:complete',
    'maintenance:edit',
    'asset:edit',
    'asset:approve',
    'asset:retire',
    'location:manage',
    'user:manage',
    'customer:manage',
    'import:run',
    'stock:view',
    'stock:manage',
    'loaner:manage',
    'customer:view',
  ],
  TECHNICIAN: [
    'maintenance:claim',
    'maintenance:complete',
    'maintenance:edit',
    'stock:view',
    'customer:view',
  ],
};

// Permissions an ADMIN may grant to a TECHNICIAN on top of the role defaults.
export const GRANTABLE_PERMISSIONS = ['asset:edit', 'location:manage', 'stock:manage', 'loaner:manage', 'customer:view'] as const;

// ─── Checks ───────────────────────────────────────────────────────────────────

/** Base permissions granted by a role (empty array for unknown roles). */
export function permissionsForRole(role: string): Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}
