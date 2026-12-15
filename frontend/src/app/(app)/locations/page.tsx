'use client';

import * as React from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';

import { LocationForm } from '@/components/locations/location-form';
import { LocationTable } from '@/components/locations/location-table';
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
  createLocation,
  deleteLocation,
  deleteLocationMap,
  updateLocation,
  uploadLocationMap,
  useLocations,
} from '@/hooks/useLocations';
import { useSession } from '@/hooks/useSession';
import { ApiError } from '@/lib/api';
import { has, isAdmin } from '@/lib/permissions';
import type { LocationWithCount } from '@/lib/types';
import type { LocationInput } from '@/lib/validators';

export default function LocationsPage() {
  const { user } = useSession();
  const { data, error, isLoading, mutate } = useLocations();

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<LocationWithCount | null>(null);
  const [deleting, setDeleting] = React.useState<LocationWithCount | null>(null);

  const canManage = has(user, 'location:manage');
  const canDelete = isAdmin(user);
  const items = data ?? [];

  async function handleCreate(values: LocationInput) {
    try {
      await createLocation(values);
      toast.success('เพิ่มสถานที่สำเร็จ');
      setCreateOpen(false);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'เพิ่มสถานที่ไม่สำเร็จ');
    }
  }

  async function handleEdit(values: LocationInput) {
    if (!editing) return;
    try {
      await updateLocation(editing.id, values);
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
      await deleteLocation(deleting.id);
      toast.success('ลบสถานที่สำเร็จ');
      setDeleting(null);
      await mutate();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        toast.error('ไม่สามารถลบได้ เนื่องจากมีครุภัณฑ์ใช้งานอยู่ในสถานที่นี้');
      } else if (err instanceof ApiError && err.status === 404) {
        toast.error('ไม่พบสถานที่นี้ในระบบ');
      } else {
        toast.error(err instanceof Error ? err.message : 'ลบสถานที่ไม่สำเร็จ');
      }
    }
  }

  async function handleUploadMap(location: LocationWithCount, imageData: string) {
    try {
      await uploadLocationMap(location.id, imageData);
      toast.success('อัปโหลดแผนที่สำเร็จ');
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'อัปโหลดแผนที่ไม่สำเร็จ');
    }
  }

  async function handleDeleteMap(location: LocationWithCount) {
    try {
      await deleteLocationMap(location.id);
      toast.success('ลบแผนที่สำเร็จ');
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ลบแผนที่ไม่สำเร็จ');
    }
  }

  return (
    <div data-testid="locations-page" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">สถานที่</h1>
          <p className="text-muted-foreground">จัดการสถานที่ติดตั้งครุภัณฑ์และแผนที่</p>
        </div>
        {canManage ? (
          <Button data-testid="location-add-button" onClick={() => setCreateOpen(true)}>
            <Plus />
            เพิ่มสถานที่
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
          title="ยังไม่มีสถานที่"
          description="เพิ่มสถานที่เพื่อใช้กำหนดตำแหน่งครุภัณฑ์"
        />
      ) : (
        <LocationTable
          locations={items}
          canManage={canManage}
          canDelete={canDelete}
          onEdit={setEditing}
          onDelete={setDeleting}
          onUploadMap={handleUploadMap}
          onDeleteMap={handleDeleteMap}
        />
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>เพิ่มสถานที่</DialogTitle>
            <DialogDescription>ระบุชื่อสถานที่ใหม่</DialogDescription>
          </DialogHeader>
          <LocationForm
            submitLabel="เพิ่มสถานที่"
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
            <DialogTitle>แก้ไขสถานที่</DialogTitle>
            <DialogDescription>แก้ไขชื่อสถานที่</DialogDescription>
          </DialogHeader>
          {editing ? (
            <LocationForm
              submitLabel="บันทึก"
              defaultValues={{ name: editing.name }}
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
            <DialogTitle>ลบสถานที่</DialogTitle>
            <DialogDescription>
              ยืนยันการลบ “{deleting?.name}” การลบจะถาวรและทำได้เมื่อไม่มีครุภัณฑ์ในสถานที่นี้
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              ยกเลิก
            </Button>
            <Button
              variant="destructive"
              data-testid="location-delete-confirm"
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
