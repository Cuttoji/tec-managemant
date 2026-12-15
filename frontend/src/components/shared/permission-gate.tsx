'use client';

import * as React from 'react';

import { useSession } from '@/hooks/useSession';
import { has, hasRole } from '@/lib/permissions';
import type { Permission, Role } from '@/lib/types';

interface PermissionGateProps {
  /** ต้องมี permission นี้จึงจะผ่าน */
  permission?: Permission | string;
  /** ต้องมี role นี้จึงจะผ่าน */
  role?: Role;
  /** เมื่อไม่มีสิทธิ์: ซ่อน (hide) หรือทำให้กดไม่ได้ (disable) */
  mode?: 'hide' | 'disable';
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * ซ่อน/disable UI ตามสิทธิ์ — เป็น UX เท่านั้น
 * backend ยังตรวจสิทธิ์ซ้ำเสมอ (ห้ามถือว่าซ่อนแล้วปลอดภัย)
 */
export function PermissionGate({
  permission,
  role,
  mode = 'hide',
  fallback = null,
  children,
}: PermissionGateProps) {
  const { user, isLoading } = useSession();

  if (isLoading) return null;

  const allowed =
    (permission ? has(user, permission) : true) &&
    (role ? hasRole(user, role) : true);

  if (allowed) return <>{children}</>;

  if (mode === 'disable') {
    return (
      <span
        aria-disabled="true"
        data-testid="permission-gate-disabled"
        className="pointer-events-none inline-block opacity-50"
      >
        {children}
      </span>
    );
  }

  return <>{fallback}</>;
}
