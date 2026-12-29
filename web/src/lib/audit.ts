import type { Tx } from './db';

export type AuditTarget = 'repair' | 'asset' | 'customer' | 'contract' | 'meter' | 'stock' | 'claim' | 'user' | 'line';

export const AUDIT_TARGETS: Record<AuditTarget, string> = {
  repair: 'งานซ่อม', asset: 'ครุภัณฑ์', customer: 'ลูกค้าและสถานที่', contract: 'สัญญา', meter: 'มิเตอร์',
  stock: 'อะไหล่', claim: 'เคลม', user: 'ผู้ใช้', line: 'LINE',
};

export const AUDIT_FIELDS: Record<string, string> = {
  tag: 'รหัส', serial: 'Serial', type: 'ชนิด', brand: 'ยี่ห้อ', model: 'รุ่น', spec: 'รายละเอียด', status: 'สถานะ', publicCode: 'รหัส QR',
  purchaseDate: 'วันที่ซื้อ', retiredAt: 'วันที่ปลด', customerId: 'ลูกค้าเลขที่', locationId: 'สถานที่เลขที่', contractId: 'สัญญาเลขที่', assetId: 'เครื่องเลขที่',
  addedById: 'ผู้เพิ่มเลขที่', name: 'ชื่อ', contactName: 'ผู้ติดต่อ', phone: 'เบอร์โทร', contactPhone: 'เบอร์โทร', contactAddress: 'ที่อยู่',
  email: 'อีเมล', address: 'ที่อยู่', notes: 'หมายเหตุ', note: 'หมายเหตุ', isActive: 'ใช้งานอยู่', startDate: 'เริ่ม', endDate: 'สิ้นสุด',
  priceBw: 'ราคาขาวดำ', priceColor: 'ราคาสี', monthlyRent: 'ค่าเช่าต่อเดือน', code: 'รหัส', kind: 'ชนิด', unit: 'หน่วย', minQty: 'เตือนเมื่อเหลือ',
  partId: 'อะไหล่เลขที่', qty: 'จำนวน', unitCost: 'ต้นทุนต่อหน่วย', to: 'โอนให้', toId: 'โอนให้เลขที่', supplier: 'ผู้ขาย', number: 'เลขที่เคลม', sentDate: 'วันที่ส่ง',
  role: 'บทบาท', password: 'รหัสผ่าน', passwordHash: 'รหัสผ่าน', canEditAssets: 'แก้ครุภัณฑ์', canManageLocations: 'จัดการสถานที่', canManageStock: 'จัดการสต็อก',
  onSite: 'ซ่อมหน้างาน', symptom: 'อาการเสีย', request: 'ความต้องการเพิ่ม', accessories: 'สิ่งที่นำมาด้วย', warranty: 'ประกันสินค้า',
  quoteMode: 'เรื่องราคา', estimate: 'ประเมินราคา', dueDate: 'วันนัด', technicianId: 'ช่างเลขที่', result: 'ผลซ่อม', vat: 'VAT',
  warrantyDays: 'ประกันงานซ่อม (วัน)', items: 'รายการราคา', readings: 'เลขมิเตอร์', assetIds: 'เครื่อง',
};

export interface Change { field: string; from: unknown; to: unknown }

const HIDDEN = /password|sessionVersion|publicCode/i;
const plain = (value: unknown): unknown => JSON.parse(JSON.stringify(value ?? null));

/** The fields that differ. Secrets are named but never copied. */
export function diff(before: object | null, after: object | null): Change[] {
  const a = (plain(before) ?? {}) as Record<string, unknown>;
  const b = (plain(after) ?? {}) as Record<string, unknown>;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .filter((field) => field !== 'id' && JSON.stringify(a[field] ?? null) !== JSON.stringify(b[field] ?? null))
    .map((field) => HIDDEN.test(field)
      ? { field, from: '•••', to: '•••' }
      : { field, from: a[field] ?? null, to: b[field] ?? null });
}

/** Written in the same transaction as the change, so neither exists without the other. */
export async function audit(
  tx: Tx,
  userId: number | null,
  target: AuditTarget,
  targetId: number | null,
  action: string,
  before: object | null = null,
  after: object | null = null,
) {
  const changes = diff(before, after);
  await tx.auditLog.create({
    data: {
      userId, targetType: target, targetId, action,
      changes: changes.length > 0 ? JSON.stringify(changes) : null,
    },
  });
}
