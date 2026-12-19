'use client';

import * as React from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';

import { PartForm } from '@/components/parts/part-form';
import { PartTable } from '@/components/parts/part-table';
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
import { useSession } from '@/hooks/useSession';
import { createPart, deletePart, updatePart, useParts } from '@/hooks/useStock';
import { ApiError } from '@/lib/api';
import { has } from '@/lib/permissions';
import type { Part } from '@/lib/types';
import type { PartInput } from '@/lib/validators';

export default function PartsPage() {
  const { user } = useSession();
  const { data, error, isLoading, mutate } = useParts();

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Part | null>(null);
  const [deleting, setDeleting] = React.useState<Part | null>(null);

  const canManage = has(user, 'stock:manage');
  const items = data ?? [];

  async function handleCreate(values: PartInput) {
    try {
      await createPart(values);
      toast.success('เพิ่มวัสดุ/อะไหล่สำเร็จ');
      setCreateOpen(false);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'เพิ่มวัสดุ/อะไหล่ไม่สำเร็จ');
    }
  }

  async function handleEdit(values: PartInput) {
    if (!editing) return;
    try {
      await updatePart(editing.id, values);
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
      await deletePart(deleting.id);
      toast.success('ลบวัสดุ/อะไหล่สำเร็จ');
      setDeleting(null);
      await mutate();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        toast.error('ไม่สามารถลบได้ เนื่องจากมีการเคลื่อนไหวหรือยอดคงเหลือของรายการนี้');
      } else if (err instanceof ApiError && err.status === 404) {
        toast.error('ไม่พบรายการนี้ในระบบ');
      } else {
        toast.error(err instanceof Error ? err.message : 'ลบวัสดุ/อะไหล่ไม่สำเร็จ');
      }
    }
  }

  return (
    <div data-testid="parts-page" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">วัสดุ/อะไหล่</h1>
          <p className="text-muted-foreground">จัดการรายการวัสดุและอะไหล่สำหรับงานซ่อม</p>
        </div>
        {canManage ? (
          <Button data-testid="part-add-button" onClick={() => setCreateOpen(true)}>
            <Plus />
            เพิ่มรายการ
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
          title="ยังไม่มีวัสดุ/อะไหล่"
          description="เพิ่มรายการเพื่อเริ่มบริหารสต็อก"
        />
      ) : (
        <PartTable
          parts={items}
          canManage={canManage}
          onEdit={setEditing}
          onDelete={setDeleting}
        />
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>เพิ่มวัสดุ/อะไหล่</DialogTitle>
            <DialogDescription>กรอกรายละเอียดรายการใหม่</DialogDescription>
          </DialogHeader>
          <PartForm
            submitLabel="เพิ่มรายการ"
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
            <DialogTitle>แก้ไขวัสดุ/อะไหล่</DialogTitle>
            <DialogDescription>แก้ไขรายละเอียดรายการ</DialogDescription>
          </DialogHeader>
          {editing ? (
            <PartForm
              defaultValues={{
                code: editing.code,
                name: editing.name,
                kind: editing.kind,
                unit: editing.unit,
                minQty: editing.minQty ?? '',
                isActive: editing.isActive,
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
            <DialogTitle>ลบวัสดุ/อะไหล่</DialogTitle>
            <DialogDescription>
              ยืนยันการลบ “{deleting?.name}” การลบจะถาวรและทำได้เมื่อไม่มีการเคลื่อนไหวหรือยอดคงเหลือของรายการนี้
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              ยกเลิก
            </Button>
            <Button
              variant="destructive"
              data-testid="part-delete-confirm"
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
