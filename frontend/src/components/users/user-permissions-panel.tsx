'use client';

import * as React from 'react';
import { toast } from 'sonner';

import { ErrorState, LoadingState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { permissionLabel } from '@/components/users/user-table';
import {
  grantPermission,
  revokePermission,
  useUserPermissions,
} from '@/hooks/useUsers';
import type { User } from '@/lib/types';
import {
  DEFAULT_TECHNICIAN_PERMISSIONS,
  GRANTABLE_PERMISSIONS,
} from '@/lib/validators';
import { cn } from '@/lib/utils';

/** แผงจัดการสิทธิ์ของ TECHNICIAN (ADMIN เท่านั้น) — มอบ/เพิกถอน GRANTABLE permissions */
export function UserPermissionsPanel({
  user,
  onChanged,
}: {
  user: User;
  onChanged: () => void | Promise<void>;
}) {
  const { data, error, isLoading, mutate } = useUserPermissions(user.id);
  const [busy, setBusy] = React.useState<string | null>(null);

  const granted = data?.permissions ?? user.permissions ?? [];

  async function handleToggle(permission: string) {
    const isGranted = granted.includes(permission);
    setBusy(permission);
    try {
      if (isGranted) {
        await revokePermission(user.id, permission);
        toast.success('เพิกถอนสิทธิ์สำเร็จ');
      } else {
        await grantPermission(user.id, permission);
        toast.success('มอบสิทธิ์สำเร็จ');
      }
      await mutate();
      await onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ปรับสิทธิ์ไม่สำเร็จ');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div data-testid="user-permissions-panel" className="space-y-4">
      <p className="text-sm text-muted-foreground">
        ผู้ใช้: <span className="font-medium text-foreground">{user.name}</span>
      </p>

      <div className="space-y-2">
        <Label>สิทธิ์พื้นฐาน (เพิกถอนไม่ได้)</Label>
        <div className="flex flex-wrap gap-1">
          {DEFAULT_TECHNICIAN_PERMISSIONS.map((permission) => (
            <span
              key={permission}
              className="inline-flex rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
            >
              {permissionLabel(permission)}
            </span>
          ))}
        </div>
      </div>

      <Separator />

      <div className="space-y-2">
        <Label>สิทธิ์ที่มอบเพิ่มได้</Label>
        {isLoading ? (
          <LoadingState className="min-h-[120px]" label="กำลังโหลดสิทธิ์..." />
        ) : error ? (
          <ErrorState
            className="min-h-[120px]"
            title="โหลดสิทธิ์ไม่สำเร็จ"
            description={error instanceof Error ? error.message : undefined}
          />
        ) : (
          <ul className="space-y-2">
            {GRANTABLE_PERMISSIONS.map((permission) => {
              const isGranted = granted.includes(permission);
              return (
                <li
                  key={permission}
                  className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2"
                >
                  <span className="text-sm">{permissionLabel(permission)}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant={isGranted ? 'outline' : 'default'}
                    data-testid={`permission-toggle-${permission}`}
                    aria-pressed={isGranted}
                    disabled={busy === permission}
                    onClick={() => void handleToggle(permission)}
                  >
                    <span className={cn(busy === permission && 'opacity-70')}>
                      {isGranted ? 'เพิกถอน' : 'มอบสิทธิ์'}
                    </span>
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
