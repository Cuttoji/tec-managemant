'use client';

import * as React from 'react';
import Image from 'next/image';
import { ImageOff, Loader2, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import type { LocationWithCount } from '@/lib/types';

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** อ่านไฟล์เป็น data URL (base64) สำหรับส่งไป POST map-image */
function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** เซลล์แผนที่ — thumbnail + ปุ่มอัปโหลด/ลบแผนที่ (permission: location:manage) */
export function MapImageCell({
  location,
  canManage,
  onUpload,
  onDelete,
}: {
  location: LocationWithCount;
  canManage: boolean;
  onUpload: (imageData: string) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error('รองรับเฉพาะไฟล์ภาพ JPG, PNG หรือ WEBP');
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error('ไฟล์ภาพต้องมีขนาดไม่เกิน 5 MB');
      return;
    }

    let imageData: string;
    try {
      imageData = await readAsDataUrl(file);
    } catch {
      toast.error('อ่านไฟล์ภาพไม่สำเร็จ');
      return;
    }

    setBusy(true);
    try {
      await onUpload(imageData);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      {location.mapImageUrl ? (
        <Image
          data-testid="location-map-image"
          src={location.mapImageUrl}
          alt={`แผนที่ ${location.name}`}
          width={64}
          height={40}
          unoptimized
          className="h-10 w-16 rounded border border-border object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex h-10 w-16 items-center justify-center rounded border border-dashed border-border text-muted-foreground"
        >
          <ImageOff className="h-4 w-4" />
        </span>
      )}

      {canManage ? (
        <>
          <input
            ref={inputRef}
            data-testid="location-map-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleFileChange}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            title="อัปโหลดแผนที่"
            onClick={() => inputRef.current?.click()}
          >
            {busy ? <Loader2 className="animate-spin" /> : <Upload />}
            <span className="hidden sm:inline">อัปโหลด</span>
          </Button>
          {location.mapImageUrl ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="location-map-delete-button"
              disabled={busy}
              title="ลบแผนที่"
              onClick={() => void onDelete()}
            >
              <Trash2 />
            </Button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
