'use client';

import * as React from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';

import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { UserForm } from '@/components/users/user-form';
import { UserPermissionsPanel } from '@/components/users/user-permissions-panel';
import { UserTable } from '@/components/users/user-table';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { createUser, deactivateUser, updateUser, useUsers } from '@/hooks/useUsers';
import { useSession } from '@/hooks/useSession';
import { ApiError } from '@/lib/api';
import { isAdmin } from '@/lib/permissions';
import type { User } from '@/lib/types';
import type { UserCreateInput, UserUpdateInput } from '@/lib/validators';

export default function UsersPage() {
  const { user, isLoading: sessionLoading } = useSession();
  const admin = isAdmin(user);
  const { data, error, isLoading, mutate } = useUsers();

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<User | null>(null);
  const [deactivating, setDeactivating] = React.useState<User | null>(null);
  const [managing, setManaging] = React.useState<User | null>(null);

  if (sessionLoading) {
    return <LoadingState label="กำลังตรวจสอบสิทธิ์การเข้าใช้งาน..." />;
  }

  if (!admin) {
    return (
      <div data-testid="users-page" className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">ผู้ใช้งาน</h1>
          <p className="text-muted-foreground">จัดการบัญชีผู้ใช้และสิทธิ์การเข้าถึง</p>
        </div>
        <EmptyState
          title="ไม่มีสิทธิ์เข้าถึง"
          description="หน้านี้สำหรับผู้ดูแลระบบ (ADMIN) เท่านั้น"
        />
      </div>
    );
  }

  const items = data ?? [];

  async function handleCreate(values: UserCreateInput) {
    try {
      await createUser(values);
      toast.success('เพิ่มผู้ใช้สำเร็จ');
      setCreateOpen(false);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'เพิ่มผู้ใช้ไม่สำเร็จ');
    }
  }

  async function handleEdit(values: UserUpdateInput) {
    if (!editing) return;
    try {
      await updateUser(editing.id, values);
      toast.success('บันทึกการแก้ไขสำเร็จ');
      setEditing(null);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'บันทึกการแก้ไขไม่สำเร็จ');
    }
  }

  async function handleDeactivate() {
    if (!deactivating) return;
    try {
      await deactivateUser(deactivating.id);
      toast.success('ปิดการใช้งานผู้ใช้สำเร็จ');
      setDeactivating(null);
      await mutate();
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        toast.error('ไม่สามารถปิดการใช้งานบัญชีของตนเองได้');
      } else {
        toast.error(err instanceof Error ? err.message : 'ปิดการใช้งานไม่สำเร็จ');
      }
    }
  }

  return (
    <div data-testid="users-page" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">ผู้ใช้งาน</h1>
          <p className="text-muted-foreground">จัดการบัญชีผู้ใช้และสิทธิ์การเข้าถึง</p>
        </div>
        <Button data-testid="user-add-button" onClick={() => setCreateOpen(true)}>
          <Plus />
          เพิ่มผู้ใช้
        </Button>
      </div>

      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState
          title="โหลดข้อมูลไม่สำเร็จ"
          description={error instanceof Error ? error.message : undefined}
        />
      ) : items.length === 0 ? (
        <EmptyState title="ยังไม่มีผู้ใช้งาน" description="เพิ่มผู้ใช้เพื่อเริ่มใช้งานระบบ" />
      ) : (
        <UserTable
          users={items}
          onEdit={setEditing}
          onManagePermissions={setManaging}
          onDeactivate={setDeactivating}
        />
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-2xl">
          <DialogHeader>
            <DialogTitle>เพิ่มผู้ใช้</DialogTitle>
            <DialogDescription>กรอกข้อมูลบัญชีผู้ใช้ใหม่</DialogDescription>
          </DialogHeader>
          <UserForm
            mode="create"
            submitLabel="เพิ่มผู้ใช้"
            onSubmit={handleCreate}
            onCancel={() => setCreateOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>แก้ไขผู้ใช้</DialogTitle>
            <DialogDescription>แก้ไขชื่อและทักษะหลัก</DialogDescription>
          </DialogHeader>
          {editing ? (
            <UserForm
              mode="edit"
              submitLabel="บันทึก"
              defaultValues={{
                name: editing.name,
                primarySkill: editing.primarySkill ?? '',
                email: editing.email,
              }}
              onSubmit={handleEdit}
              onCancel={() => setEditing(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={managing !== null}
        onOpenChange={(open) => {
          if (!open) setManaging(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>จัดการสิทธิ์</DialogTitle>
            <DialogDescription>
              มอบหรือเพิกถอนสิทธิ์เพิ่มเติมให้ผู้ใช้ช่างเทคนิค
            </DialogDescription>
          </DialogHeader>
          {managing ? (
            <UserPermissionsPanel user={managing} onChanged={() => void mutate()} />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={deactivating !== null}
        onOpenChange={(open) => {
          if (!open) setDeactivating(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ปิดการใช้งานผู้ใช้</DialogTitle>
            <DialogDescription>
              ยืนยันการปิดการใช้งาน “{deactivating?.name}” ระบบจะเพิกถอน API token ของผู้ใช้รายนี้ด้วย
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeactivating(null)}>
              ยกเลิก
            </Button>
            <Button
              variant="destructive"
              data-testid="user-deactivate-confirm"
              onClick={handleDeactivate}
            >
              ปิดการใช้งาน
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
