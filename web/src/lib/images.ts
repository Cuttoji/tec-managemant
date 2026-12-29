import 'server-only';

import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { UserError } from './errors';

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const;
const NAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

const folder = () => path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || 'uploads');

/** The type is read from the bytes. The name and type sent by the browser are not trusted. */
export function imageType(bytes: Uint8Array): keyof typeof TYPES | null {
  const hex = Buffer.from(bytes.subarray(0, 12)).toString('hex');
  if (hex.startsWith('ffd8ff')) return 'jpg';
  if (hex.startsWith('89504e470d0a1a0a')) return 'png';
  if (hex.startsWith('52494646') && hex.slice(16) === '57454250') return 'webp';
  return null;
}

/** Stores a photo and returns its file name. */
async function saveImage(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new UserError('รูปใหญ่เกิน 5 MB', { photo: 'รูปใหญ่เกิน 5 MB' });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = imageType(bytes);
  if (!type) throw new UserError('ใช้ได้เฉพาะรูป JPG, PNG หรือ WebP', { photo: 'ใช้ได้เฉพาะรูป JPG, PNG หรือ WebP' });
  const name = `${randomUUID()}.${type}`;
  await mkdir(folder(), { recursive: true });
  await writeFile(path.join(folder(), name), bytes);
  return name;
}

export const deleteImage = (name: string) => unlink(path.join(folder(), name)).catch(() => {});

export async function readImage(name: string) {
  const type = NAME.exec(name)?.[1] as keyof typeof TYPES | undefined;
  if (!type) return null;
  const bytes = await readFile(path.join(folder(), name)).catch(() => null);
  return bytes && { bytes, type: TYPES[type] };
}

/** Stores the photo of a form, then runs `save` with its file name, or null when none was chosen. If `save` fails, the file goes too. */
export async function withPhoto<T>(photo: unknown, save: (file: string | null) => Promise<T>): Promise<T> {
  const file = photo instanceof File && photo.size > 0 ? await saveImage(photo) : null;
  try {
    return await save(file);
  } catch (error) {
    if (file) await deleteImage(file);
    throw error;
  }
}
