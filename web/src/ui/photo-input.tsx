'use client';

import * as React from 'react';

const LONGEST = 1600;

/** Phone photos can be over 10 MB. Shrinks one before it is sent; if that fails the original goes. */
async function shrink(file: File): Promise<File> {
  try {
    const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, LONGEST / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    return blob ? new File([blob], 'photo.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    return file;
  }
}

export function PhotoInput({ label, required }: { label: string; required?: boolean }) {
  const [busy, setBusy] = React.useState(false);
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      <input
        type="file" name="photo" accept="image/*" required={required} disabled={busy} className="input"
        onChange={async (event) => {
          const input = event.currentTarget;
          const file = input.files?.[0];
          if (!file) return;
          setBusy(true);
          const small = new DataTransfer();
          small.items.add(await shrink(file));
          input.files = small.files;
          setBusy(false);
        }}
      />
      {busy ? <span className="note">กำลังย่อรูป…</span> : null}
    </label>
  );
}
