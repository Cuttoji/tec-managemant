import type { Prisma } from '@prisma/client';

export const ASSET_TYPES = { PRINTER: 'เครื่องพิมพ์', COMPUTER: 'คอมพิวเตอร์', SCANNER: 'สแกนเนอร์', OTHER: 'อื่น ๆ' } as const;
export type AssetType = keyof typeof ASSET_TYPES;

export const ASSET_STATUS = { PENDING: 'รอตรวจสอบ', ACTIVE: 'ใช้งาน', REJECTED: 'ไม่ผ่านตรวจ', RETIRED: 'ปลดแล้ว' } as const;
export type AssetStatus = keyof typeof ASSET_STATUS;

/** Machines that can be repaired and labelled. */
export const IN_USE: Prisma.AssetWhereInput = { status: { in: ['PENDING', 'ACTIVE'] } };

export const typeLabel = (type: string) => ASSET_TYPES[type as AssetType] ?? type;

/** Many models already start with the brand, as BRAdmin writes them. */
export const machineName = ({ type, brand, model }: { type: string; brand: string | null; model: string | null }) =>
  brand && model?.toLowerCase().startsWith(brand.toLowerCase()) ? model : [brand, model].filter(Boolean).join(' ') || typeLabel(type);

/** Does `q` mean exactly this machine? True for a scanned label, its full serial or its tag. */
export const isExact = (q: string, { serial, tag }: { serial: string; tag: string | null }) =>
  /\/(s|assets)\//.test(q) || [serial, tag].some((v) => v?.toLowerCase() === q.toLowerCase());

/**
 * Tag, serial, brand, model, customer or place. A scanner that reads a QR label types its whole
 * address, so /assets/12 (old labels) and /s/code (new labels) are understood too.
 */
export function searchAssets(q: string): Prisma.AssetWhereInput {
  const code = /\/s\/([\w-]{22})\/?$/.exec(q)?.[1];
  if (code) return { publicCode: code };
  const id = Number(/\/assets\/(\d{1,9})\/?$/.exec(q)?.[1]);
  if (id > 0) return { id };
  const contains = { contains: q };
  return {
    OR: [
      { tag: contains }, { serial: contains }, { brand: contains }, { model: contains },
      { customer: { name: contains } }, { location: { name: contains } },
    ],
  };
}
