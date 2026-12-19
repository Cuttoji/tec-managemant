'use client';

import * as React from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';

import { CustomerForm } from '@/components/customers/customer-form';
import { CustomerTable } from '@/components/customers/customer-table';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  createCustomer,
  deleteCustomer,
  updateCustomer,
  useCustomers,
} from '@/hooks/useCustomers';
import { useSession } from '@/hooks/useSession';
import { ApiError } from '@/lib/api';
import { has, isAdmin } from '@/lib/permissions';
import type { CustomerWithCounts } from '@/lib/types';
import type { CustomerInput } from '@/lib/validators';

export default function CustomersPage() {
  const { user } = useSession();
  const { data, error, isLoading, mutate } = useCustomers();

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CustomerWithCounts | null>(null);
  const [deleting, setDeleting] = React.useState<CustomerWithCounts | null>(null);

  const canManage = has(user, 'customer:manage');
  const canDelete = isAdmin(user);
  const items = data ?? [];

  async function handleCreate(values: CustomerInput) {
    try {
      await createCustomer(values);
      toast.success('เพิ่มลูกค้าสำเร็จ');
      setCreateOpen(false);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'เพิ่มลูกค้าไม่สำเร็จ');
    }
  }

  async function handleEdit(values: CustomerInput) {
    if (!editing) return;
    try {
      await updateCustomer(editing.id, values);
      toast.success('บันทึกการแก้ไขสำเร็จ');
      setEditing(null);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'บันทึกการแก้ไขไม่สำเร็จ');
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteCustomer(deleting.id);
      toast.success('ลบลูกค้าสำเร็จ');
      setDeleting(null);
      await mutate();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        toast.error('ไม่สามารถลบได้ เนื่องจากมีครุภัณฑ์ สัญญา หรือสถานที่เชื่อมโยงอยู่กับลูกค้านี้');
      } else if (err instanceof ApiError && err.status === 404) {
        toast.error('ไม่พบลูกค้านี้ในระบบ');
      } else {
        toast.error(err instanceof Error ? err.message : 'ลบลูกค้าไม่สำเร็จ');
      }
    }
  }

  return (
    <div data-testid="customers-page" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">ลูกค้า</h1>
          <p className="text-muted-foreground">จัดการข้อมูลลูกค้าและสัญญา</p>
        </div>
        {canManage ? (
          <Button data-testid="customer-add-button" onClick={() => setCreateOpen(true)}>
            <Plus />
            เพิ่มลูกค้า
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState
          title="โหลดข้อมูลไม่สำเร็จ"
          description={error instanceof Error ? error.message : undefined}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="ยังไม่มีลูกค้า"
          description="เพิ่มลูกค้าเพื่อเริ่มจัดการข้อมูลลูกค้าและสัญญา"
        />
      ) : (
        <CustomerTable
          customers={items}
          canManage={canManage}
          canDelete={canDelete}
          onEdit={setEditing}
          onDelete={setDeleting}
        />
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>เพิ่มลูกค้า</DialogTitle>
            <DialogDescription>กรอกรายละเอียดลูกค้าใหม่</DialogDescription>
          </DialogHeader>
          <CustomerForm
            submitLabel="เพิ่มลูกค้า"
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
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>แก้ไขลูกค้า</DialogTitle>
            <DialogDescription>แก้ไขรายละเอียดลูกค้า</DialogDescription>
          </DialogHeader>
          {editing ? (
            <CustomerForm
              defaultValues={{
                name: editing.name,
                contactName: editing.contactName ?? '',
                phone: editing.phone ?? '',
                email: editing.email ?? '',
                isActive: editing.isActive,
                notes: editing.notes ?? '',
              }}
              submitLabel="บันทึก"
              onSubmit={handleEdit}
              onCancel={() => setEditing(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ลบลูกค้า</DialogTitle>
            <DialogDescription>
              ยืนยันการลบ “{deleting?.name}” การลบจะถาวรและทำได้เมื่อไม่มีครุภัณฑ์ สัญญา หรือสถานที่เชื่อมโยงอยู่กับลูกค้านี้
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              ยกเลิก
            </Button>
            <Button
              variant="destructive"
              data-testid="customer-delete-confirm"
              onClick={handleDelete}
            >
              ลบ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
