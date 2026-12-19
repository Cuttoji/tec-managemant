'use client';

import { KeyRound, Pencil, UserX } from 'lucide-react';

import { DataTable, type DataTableColumn } from '@/components/data-table/data-table';
import { Button } from '@/components/ui/button';
import type { Role, User } from '@/lib/types';
import { cn } from '@/lib/utils';

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'ผู้ดูแลระบบ',
  TECHNICIAN: 'ช่างเทคนิค',
};

export const ROLE_OPTIONS: { value: Role; label: string }[] = (
  Object.keys(ROLE_LABELS) as Role[]
).map((value) => ({ value, label: ROLE_LABELS[value] }));

/** ป้ายชื่อ permission ภาษาไทย (ใช้ทั้งตารางและแผงจัดการสิทธิ์) */
export const PERMISSION_LABELS: Record<string, string> = {
  'maintenance:claim': 'รับงานซ่อม',
  'maintenance:complete': 'ปิดงานซ่อม',
  'maintenance:edit': 'แก้ไขรายละเอียดงานซ่อม',
  'asset:edit': 'แก้ไขครุภัณฑ์',
  'asset:approve': 'อนุมัติครุภัณฑ์',
  'asset:retire': 'ปลดระวางครุภัณฑ์',
  'location:manage': 'จัดการสถานที่',
  'user:manage': 'จัดการผู้ใช้',
  'import:run': 'นำเข้า BRAdmin',
  'stock:view': 'ดูข้อมูลสต็อก',
  'stock:manage': 'จัดการสต็อก (รับเข้า/โอน/ปรับยอด/เคลม)',
};

export function permissionLabel(permission: string): string {
  return PERMISSION_LABELS[permission] ?? permission;
}

export function RoleBadge({ role }: { role: Role }) {
  const isAdminRole = role === 'ADMIN';
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
        isAdminRole
          ? 'bg-primary/10 text-foreground'
          : 'bg-muted text-muted-foreground',
      )}
    >
      {ROLE_LABELS[role] ?? role}
    </span>
  );
}

function PermissionChips({ permissions }: { permissions: string[] }) {
  if (permissions.length === 0) return <span>—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {permissions.map((permission) => (
        <span
          key={permission}
          className="inline-flex rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground"
        >
          {permissionLabel(permission)}
        </span>
      ))}
    </div>
  );
}

export function UserTable({
  users,
  onEdit,
  onManagePermissions,
  onDeactivate,
}: {
  users: User[];
  onEdit: (user: User) => void;
  onManagePermissions: (user: User) => void;
  onDeactivate: (user: User) => void;
}) {
  const columns: DataTableColumn<User>[] = [
    {
      key: 'name',
      header: 'ชื่อ',
      render: (user) => <span className="font-medium">{user.name}</span>,
    },
    {
      key: 'email',
      header: 'อีเมล',
      render: (user) => user.email,
    },
    {
      key: 'role',
      header: 'บทบาท',
      render: (user) => <RoleBadge role={user.role} />,
    },
    {
      key: 'primarySkill',
      header: 'ทักษะหลัก',
      render: (user) => user.primarySkill ?? '—',
    },
    {
      key: 'permissions',
      header: 'สิทธิ์',
      render: (user) => <PermissionChips permissions={user.permissions ?? []} />,
    },
    {
      key: 'actions',
      header: '',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (user) => (
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="user-edit-button"
            onClick={() => onEdit(user)}
          >
            <Pencil />
            <span className="hidden sm:inline">แก้ไข</span>
          </Button>
          {user.role === 'TECHNICIAN' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="user-permissions-button"
              onClick={() => onManagePermissions(user)}
            >
              <KeyRound />
              <span className="hidden sm:inline">จัดการสิทธิ์</span>
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="user-deactivate-button"
            onClick={() => onDeactivate(user)}
          >
            <UserX />
            <span className="hidden sm:inline">ปิดการใช้งาน</span>
          </Button>
        </div>
      ),
    },
  ];

  return (
    <DataTable<User>
      testId="user-table"
      rowTestId="user-row"
      columns={columns}
      rows={users}
      getRowId={(user) => String(user.id)}
    />
  );
}
