'use client';

import Image from 'next/image';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { addMaintenanceImage, deleteMaintenanceImage } from '@/hooks/useMaintenance';
import type { MaintenanceImage } from '@/lib/types';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result)
      : reject(new Error('อ่านไฟล์รูปภาพไม่สำเร็จ'));
    reader.onerror = () => reject(new Error('อ่านไฟล์รูปภาพไม่สำเร็จ'));
    reader.readAsDataURL(file);
  });
}

export function MaintenanceImagesPanel({
  maintenanceId,
  images,
  canEdit,
  onChanged,
}: {
  maintenanceId: number;
  images: MaintenanceImage[];
  canEdit: boolean;
  onChanged: () => Promise<unknown>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    if (selected && !ALLOWED_IMAGE_TYPES.has(selected.type)) {
      toast.error('รองรับเฉพาะไฟล์ JPG, PNG หรือ WebP');
      event.target.value = '';
      setFile(null);
      return;
    }
    if (selected && selected.size > MAX_IMAGE_BYTES) {
      toast.error('ขนาดไฟล์ต้องไม่เกิน 5 MB');
      event.target.value = '';
      setFile(null);
      return;
    }
    setFile(selected);
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!file) {
      toast.error('กรุณาเลือกไฟล์รูปภาพ');
      return;
    }
    setBusy(true);
    try {
      await addMaintenanceImage(maintenanceId, {
        imageData: await readAsDataUrl(file),
        caption: caption.trim() || undefined,
      });
      toast.success('เพิ่มรูปภาพสำเร็จ');
      setFile(null);
      setCaption('');
      form.reset();
      await onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'เพิ่มรูปภาพไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(imageId: number) {
    setBusy(true);
    try {
      await deleteMaintenanceImage(maintenanceId, imageId);
      toast.success('ลบรูปภาพสำเร็จ');
      await onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'ลบรูปภาพไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section data-testid="maintenance-images-panel" className="space-y-4">
      {images.length === 0 ? (
        <p className="text-sm text-muted-foreground">ยังไม่มีรูปภาพประกอบ</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((image) => (
            <li
              key={image.id}
              data-testid="maintenance-image-item"
              className="overflow-hidden rounded-md border border-border"
            >
              <Image
                src={image.url}
                alt={image.caption || `รูปประกอบงานซ่อม ${maintenanceId}`}
                width={480}
                height={320}
                unoptimized
                className="h-48 w-full object-cover"
              />
              <div className="flex items-center justify-between gap-3 p-3">
                <p className="min-w-0 flex-1 truncate text-sm">
                  {image.caption || 'ไม่มีคำบรรยาย'}
                </p>
                {canEdit ? (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    data-testid={`maintenance-image-delete-${image.id}`}
                    disabled={busy}
                    aria-label={`ลบรูปภาพ ${image.caption || image.id}`}
                    onClick={() => void handleDelete(image.id)}
                  >
                    ลบ
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      {canEdit ? (
        <form
          data-testid="maintenance-image-upload-form"
          className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          onSubmit={(event) => void handleUpload(event)}
        >
          <div className="space-y-1.5">
            <Label htmlFor="maintenance-image-file">รูปภาพ (JPG, PNG, WebP ไม่เกิน 5 MB)</Label>
            <Input
              id="maintenance-image-file"
              data-testid="maintenance-image-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              disabled={busy}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="maintenance-image-caption">คำบรรยาย</Label>
            <Input
              id="maintenance-image-caption"
              data-testid="maintenance-image-caption"
              value={caption}
              maxLength={191}
              onChange={(event) => setCaption(event.target.value)}
              disabled={busy}
            />
          </div>
          <Button type="submit" data-testid="maintenance-image-upload" disabled={busy || !file}>
            {busy ? 'กำลังบันทึก...' : 'เพิ่มรูป'}
          </Button>
        </form>
      ) : null}
    </section>
  );
}
