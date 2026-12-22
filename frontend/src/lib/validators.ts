import { z } from 'zod';

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'กรุณากรอกอีเมล')
    .email('รูปแบบอีเมลไม่ถูกต้อง'),
  password: z.string().min(1, 'กรุณากรอกรหัสผ่าน'),
});

export type LoginInput = z.infer<typeof loginSchema>;

// ─── Assets (mirror backend createAssetSchema — backend/src/lib/schemas.ts) ────

export const ASSET_TYPES = ['PRINTER', 'COMPUTER', 'SCANNER', 'OTHER'] as const;

/** ข้อความว่าง → undefined (ให้ optional field ไม่ถูกส่งไป backend เป็น "") */
const optionalText = (max: number) =>
  z
    .string()
    .max(max, `ความยาวต้องไม่เกิน ${max} ตัวอักษร`)
    .optional()
    .transform((v) => (v === '' ? undefined : v));

/** ค่าจาก select/input เป็น string → coerce เป็นจำนวนเต็ม (ว่าง = ไม่ระบุ) */
const optionalInt = (min: number, max: number) =>
  z
    .union([
      z.literal(''),
      z.coerce
        .number({ error: 'กรุณากรอกเป็นตัวเลข' })
        .int('กรุณากรอกเป็นจำนวนเต็ม')
        .min(min, `ต้องไม่น้อยกว่า ${min}`)
        .max(max, `ต้องไม่เกิน ${max}`),
    ])
    .optional()
    .transform((v) => (v === '' || v === undefined ? undefined : v));

const optionalNullableInt = (min: number, max: number) =>
  z
    .union([
      z.literal(''),
      z.literal(null),
      z.coerce
        .number({ error: 'กรุณากรอกเป็นตัวเลข' })
        .int('กรุณากรอกเป็นจำนวนเต็ม')
        .min(min, `ต้องไม่น้อยกว่า ${min}`)
        .max(max, `ต้องไม่เกิน ${max}`),
    ])
    .optional()
    .transform((value) => (value === '' || value === undefined ? null : value));

/** วันที่รูปแบบ YYYY-MM-DD (ว่าง = ไม่ระบุ) */
const optionalDate = () =>
  z
    .union([
      z.literal(''),
      z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'รูปแบบวันที่ไม่ถูกต้อง (ปปปป-ดด-วว)'),
    ])
    .optional()
    .transform((v) => (v === '' || v === undefined ? undefined : v));

export const assetSchema = z.object({
  type: z.enum(ASSET_TYPES, { error: 'กรุณาเลือกประเภทครุภัณฑ์' }),
  brand: optionalText(200),
  model: optionalText(200),
  assetTag: optionalText(50),
  serialNumber: optionalText(100),
  locationId: optionalInt(1, 2147483647),
  customerId: optionalNullableInt(1, 2147483647),
  contractId: optionalNullableInt(1, 2147483647),
  cpu: optionalText(200),
  ramGb: optionalInt(1, 1024),
  storageType: optionalText(50),
  storageGb: optionalInt(1, 100000),
  purchaseDate: optionalDate(),
});

export type AssetInput = z.infer<typeof assetSchema>;
/** ค่าที่ form รับเข้ามา (ก่อน transform) — ใช้กับ react-hook-form */
export type AssetFormValues = z.input<typeof assetSchema>;

const optionalEmail = z
  .string()
  .max(191)
  .optional()
  .transform((value) => (value === '' ? undefined : value))
  .refine((value) => value === undefined || z.string().email().safeParse(value).success, {
    message: 'รูปแบบอีเมลไม่ถูกต้อง',
  });

export const customerSchema = z.object({
  name: z.string().trim().min(1, 'กรุณากรอกชื่อลูกค้า').max(191),
  contactName: optionalText(191),
  phone: optionalText(191),
  email: optionalEmail,
  isActive: z.boolean().default(true),
  notes: optionalText(5000),
});

export type CustomerInput = z.infer<typeof customerSchema>;
export type CustomerFormValues = z.input<typeof customerSchema>;

// ─── Maintenance (mirror backend/src/lib/schemas.ts) ──────────────────────────

export const MAINTENANCE_STATUSES = ['OPEN', 'IN_PROGRESS', 'COMPLETED', 'REVIEWED'] as const;

/** รับค่าจาก input/select (string) หรือค่าที่ setValue (number) แล้วแปลงเป็นตัวเลข */
const coerceNumber = z
  .union([z.string(), z.number()])
  .transform((v) => (v === '' ? Number.NaN : Number(v)));

/** จำนวนเต็มที่ต้องระบุ (ว่าง/ไม่ใช่ตัวเลข = error) */
const requiredInt = (min: number, max: number, message: string) =>
  coerceNumber.refine((v) => Number.isInteger(v) && v >= min && v <= max, { message });

export const contractSchema = z.object({
  customerId: requiredInt(1, 2147483647, 'กรุณาเลือกลูกค้า'),
  name: z.string().trim().min(1, 'กรุณากรอกชื่อสัญญา').max(191),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'กรุณาระบุวันที่เริ่มสัญญา'),
  endDate: optionalDate(),
  description: optionalText(5000),
  /** จำนวนเครื่องตามสัญญา (ว่าง = ไม่ระบุ) */
  contractedQty: optionalInt(0, 100000),
});

export type ContractInput = z.infer<typeof contractSchema>;
export type ContractFormValues = z.input<typeof contractSchema>;

// ─── Contract Rates (mirror backend createContractRateSchema) ────────────────

/** ราคาต่อแผ่น — coerce จาก string/number, ≥ 0, ≤ 99,999,999.9999, ทศนิยมไม่เกิน 4 */
const contractRatePrice = (label: string) =>
  z
    .union([z.string(), z.number()])
    .transform((value) => (value === '' ? Number.NaN : Number(value)))
    .refine(
      (value) =>
        Number.isFinite(value) &&
        value >= 0 &&
        value <= 99_999_999.9999 &&
        /^\d{1,8}(?:\.\d{1,4})?$/.test(String(value)),
      { message: `กรุณากรอก${label}ตั้งแต่ 0 และไม่เกินทศนิยม 4 ตำแหน่ง` },
    );

export const contractRateSchema = z
  .object({
    pricePerPageBw: contractRatePrice('ราคาขาวดำ'),
    pricePerPageColor: contractRatePrice('ราคาสี'),
    effectiveFrom: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'กรุณาระบุวันที่เริ่มมีผล'),
    effectiveTo: optionalDate(),
  })
  .refine((data) => !data.effectiveTo || data.effectiveTo >= data.effectiveFrom, {
    message: 'วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่มมีผล',
    path: ['effectiveTo'],
  });

export type ContractRateInput = z.infer<typeof contractRateSchema>;
export type ContractRateFormValues = z.input<typeof contractRateSchema>;

/** จำนวนเต็มแบบไม่ระบุก็ได้ (ว่าง = ไม่ส่ง) */
const maintenanceOptionalInt = (min: number, max: number) =>
  z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => (v === '' || v === undefined ? undefined : Number(v)))
    .refine((v) => v === undefined || (Number.isInteger(v) && v >= min && v <= max), {
      message: `ต้องอยู่ระหว่าง ${min} ถึง ${max}`,
    });

const maintenanceOptionalMoney = z
  .union([z.string(), z.number()])
  .optional()
  .transform((value) => (value === '' || value === undefined ? undefined : Number(value)))
  .refine(
    (value) =>
      value === undefined ||
      (Number.isFinite(value) && value >= 0 && value <= 9_999_999_999.99 &&
        /^\d{1,10}(?:\.\d{1,2})?$/.test(String(value))),
    { message: 'กรุณากรอกจำนวนเงินตั้งแต่ 0 และไม่เกินทศนิยม 2 ตำแหน่ง' },
  );

/** assetId จาก select (required positive int) */
const requiredAssetId = requiredInt(1, 2147483647, 'กรุณาเลือกครุภัณฑ์');

export const maintenanceCreateSchema = z.object({
  assetId: requiredAssetId,
  issueDetails: z
    .string()
    .min(1, 'กรุณากรอกรายละเอียดอาการ')
    .max(2000, 'ความยาวต้องไม่เกิน 2000 ตัวอักษร'),
  requesterName: optionalText(191),
  requesterContact: optionalText(191),
  partsRequested: optionalText(1000),
});

export type MaintenanceCreateInput = z.infer<typeof maintenanceCreateSchema>;
export type MaintenanceCreateValues = z.input<typeof maintenanceCreateSchema>;

/** ฟิลด์รายละเอียดการซ่อม — ใช้ร่วมกับ complete/edit */
const repairDetailsFields = {
  symptom: optionalText(500),
  partReplacedAt: optionalDate(),
  totalPageAtRepair: maintenanceOptionalInt(0, 2147483647),
  cost: maintenanceOptionalMoney,
  usedLoaner: z.boolean(),
  loanerAssetId: maintenanceOptionalInt(1, 2147483647),
  loanerPageStart: maintenanceOptionalInt(0, 2147483647),
  loanerPageEnd: maintenanceOptionalInt(0, 2147483647),
};

type RepairDetailsData = {
  usedLoaner: boolean;
  loanerAssetId?: number;
};

/** ถ้าใช้เครื่องยืมต้องระบุ loanerAssetId */
const loanerRefine = (data: RepairDetailsData) =>
  !data.usedLoaner || data.loanerAssetId !== undefined;
const LOANER_REFINE_OPTIONS = {
  message: 'กรุณาเลือกครุภัณฑ์ที่ให้ยืม',
  path: ['loanerAssetId'],
};

export const maintenanceCompleteSchema = z
  .object({
    repairDetails: z
      .string()
      .min(1, 'กรุณากรอกรายละเอียดการซ่อม')
      .max(5000, 'ความยาวต้องไม่เกิน 5000 ตัวอักษร'),
    ...repairDetailsFields,
  })
  .refine(loanerRefine, LOANER_REFINE_OPTIONS);

export const maintenanceEditSchema = z
  .object({
    ...repairDetailsFields,
    repairDetails: optionalText(5000),
  })
  .refine(loanerRefine, LOANER_REFINE_OPTIONS);

export const maintenanceReviewSchema = z.object({
  approved: z.boolean(),
  reviewNotes: optionalText(1000),
});

export const componentSchema = z.object({
  part: z
    .string()
    .min(1, 'กรุณากรอกชื่ออะไหล่')
    .max(200, 'ความยาวต้องไม่เกิน 200 ตัวอักษร'),
  quantity: requiredInt(1, 9999, 'กรุณากรอกจำนวน'),
});

export type MaintenanceCompleteInput = z.infer<typeof maintenanceCompleteSchema>;
export type MaintenanceCompleteValues = z.input<typeof maintenanceCompleteSchema>;
export type MaintenanceEditInput = z.infer<typeof maintenanceEditSchema>;
export type MaintenanceEditValues = z.input<typeof maintenanceEditSchema>;
export type MaintenanceReviewInput = z.infer<typeof maintenanceReviewSchema>;
export type MaintenanceReviewValues = z.input<typeof maintenanceReviewSchema>;
export type ComponentInput = z.infer<typeof componentSchema>;
export type ComponentFormValues = z.input<typeof componentSchema>;

// ─── Locations (mirror backend createLocationSchema — backend/src/lib/schemas.ts) ──

export const locationSchema = z.object({
  name: z
    .string()
    .min(1, 'กรุณากรอกชื่อสถานที่')
    .max(200, 'ความยาวต้องไม่เกิน 200 ตัวอักษร'),
  customerId: optionalNullableInt(1, 2147483647),
});

export type LocationInput = z.infer<typeof locationSchema>;
export type LocationFormValues = z.input<typeof locationSchema>;

// ─── Users (mirror backend createUserSchema / updateUserSchema) ───────────────

export const USER_ROLES = ['ADMIN', 'TECHNICIAN'] as const;

export const userCreateSchema = z.object({
  name: z
    .string()
    .min(1, 'กรุณากรอกชื่อ')
    .max(100, 'ความยาวต้องไม่เกิน 100 ตัวอักษร'),
  email: z
    .string()
    .min(1, 'กรุณากรอกอีเมล')
    .email('รูปแบบอีเมลไม่ถูกต้อง'),
  password: z.string().min(6, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'),
  role: z.enum(USER_ROLES, { error: 'กรุณาเลือกบทบาท' }).default('TECHNICIAN'),
  primarySkill: optionalText(200),
});

export const userUpdateSchema = z.object({
  name: z
    .string()
    .max(100, 'ความยาวต้องไม่เกิน 100 ตัวอักษร')
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
  primarySkill: optionalText(200),
});

export type UserCreateInput = z.infer<typeof userCreateSchema>;
export type UserCreateValues = z.input<typeof userCreateSchema>;
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;
export type UserUpdateValues = z.input<typeof userUpdateSchema>;

/** permission ที่ ADMIN มอบเพิ่มให้ TECHNICIAN ได้ (mirror backend rbac) */
export const GRANTABLE_PERMISSIONS = ['asset:edit', 'location:manage', 'stock:manage'] as const;

/** permission พื้นฐานของ TECHNICIAN — backend ไม่อนุญาตให้เพิกถอน */
export const DEFAULT_TECHNICIAN_PERMISSIONS = [
  'maintenance:claim',
  'maintenance:complete',
  'maintenance:edit',
  'stock:view',
] as const;

// ─── API Tokens (mirror backend createApiTokenSchema — backend/src/lib/schemas.ts) ──

export const apiTokenSchema = z.object({
  name: z
    .string()
    .min(1, 'กรุณากรอกชื่อ token')
    .max(100, 'ความยาวต้องไม่เกิน 100 ตัวอักษร'),
  // อายุ token (วัน) — ว่าง = ไม่มีวันหมดอายุ — backend รับ 1..3650
  expiresInDays: z
    .union([
      z.literal(''),
      z.coerce
        .number({ error: 'กรุณากรอกเป็นตัวเลข' })
        .int('กรุณากรอกเป็นจำนวนเต็ม')
        .min(1, 'ต้องไม่น้อยกว่า 1 วัน')
        .max(3650, 'ต้องไม่เกิน 3650 วัน'),
    ])
    .optional()
    .transform((v) => (v === '' || v === undefined ? undefined : v)),
});

export type ApiTokenInput = z.infer<typeof apiTokenSchema>;
export type ApiTokenFormValues = z.input<typeof apiTokenSchema>;

// ─── Page Counters (mirror backend createPageCounterSchema / pageCounter.ts) ──

/**
 * เพดานจำนวนหน้าต่อการบันทึก — ตรงกับ backend `MAX_PAGE_COUNTER`
 * (ค่า default 10,000,000 เมื่อไม่ได้ตั้ง env)
 */
export const MAX_PAGE_COUNTER = 10_000_000;

/** จำนวนหน้าจำเป็น — coerce จาก string/number, เป็นจำนวนเต็ม 0..MAX_PAGE_COUNTER */
const requiredPageCount = (label: string) =>
  coerceNumber.refine(
    (v) => Number.isInteger(v) && v >= 0 && v <= MAX_PAGE_COUNTER,
    { message: `กรุณากรอก${label}เป็นจำนวนเต็ม 0 - ${MAX_PAGE_COUNTER.toLocaleString('en-US')}` },
  );

/** จำนวนหน้าแบบไม่ระบุก็ได้ (ว่าง = ไม่ส่ง) */
const optionalPageCount = z
  .union([z.string(), z.number()])
  .optional()
  .transform((v) => (v === '' || v === undefined ? undefined : Number(v)))
  .refine((v) => v === undefined || (Number.isInteger(v) && v >= 0 && v <= MAX_PAGE_COUNTER), {
    message: `ต้องอยู่ระหว่าง 0 ถึง ${MAX_PAGE_COUNTER.toLocaleString('en-US')}`,
  });

/**
 * ฟอร์มกรอกเลขหน้าเอง (Phase 2.4) — ใช้ทั้ง create และ edit
 *  - `total` ต้องระบุ
 *  - `totalBw`/`totalColor` เว้นว่างได้; ถ้าระบุทั้งคู่ต้องรวมเท่ากับ `total`
 *  - `recordedAt` เว้นว่าง = ตอนนี้; ถ้าเป็นวันย้อนหลัง backend จะบังคับ ADMIN
 */
export const pageCounterSchema = z
  .object({
    total: requiredPageCount('จำนวนหน้ารวม'),
    totalBw: optionalPageCount,
    totalColor: optionalPageCount,
    recordedAt: optionalDate(),
  })
  .refine(
    (data) =>
      data.totalBw === undefined ||
      data.totalColor === undefined ||
      data.totalBw + data.totalColor === data.total,
    { message: 'จำนวนขาวดำ + สี ต้องรวมเท่ากับจำนวนหน้ารวม', path: ['totalColor'] },
  );

export type PageCounterInput = z.infer<typeof pageCounterSchema>;
export type PageCounterFormValues = z.input<typeof pageCounterSchema>;

// ─── Stock (Phase 3, mirror backend/src/lib/schemas.ts) ───────────────────────

export const PART_KINDS = ['PART', 'CONSUMABLE'] as const;
export const STOCK_LOCATION_TYPES = ['CENTRAL', 'TECHNICIAN'] as const;
export const CLAIM_STATUSES = ['PENDING', 'RECEIVED', 'REJECTED'] as const;

/** จำนวนเต็มบวกที่ต้องระบุ (จาก select/input) */
const requiredPositiveInt = (message: string) =>
  coerceNumber.refine((v) => Number.isInteger(v) && v >= 1 && v <= 2147483647, { message });

/** จำนวนนับ ≥ 1 (qty) */
const requiredQty = (message: string) =>
  coerceNumber.refine((v) => Number.isInteger(v) && v >= 1 && v <= 1_000_000, { message });

/** ราคา ≥ 0 ทศนิยมไม่เกิน 2 ตำแหน่ง (ว่าง = ไม่ระบุ) */
const optionalMoney2 = z
  .union([z.string(), z.number()])
  .optional()
  .transform((v) => (v === '' || v === undefined ? undefined : Number(v)))
  .refine(
    (v) =>
      v === undefined ||
      (Number.isFinite(v) &&
        v >= 0 &&
        v <= 99_999_999.99 &&
        /^\d{1,8}(?:\.\d{1,2})?$/.test(String(v))),
    { message: 'กรุณากรอกต้นทุนตั้งแต่ 0 และไม่เกินทศนิยม 2 ตำแหน่ง' },
  );

export const partSchema = z.object({
  code: z.string().trim().min(1, 'กรุณากรอกรหัส').max(50, 'ความยาวต้องไม่เกิน 50 ตัวอักษร'),
  name: z
    .string()
    .trim()
    .min(1, 'กรุณากรอกชื่อวัสดุ/อะไหล่')
    .max(191, 'ความยาวต้องไม่เกิน 191 ตัวอักษร'),
  kind: z.enum(PART_KINDS, { error: 'กรุณาเลือกประเภท' }),
  unit: optionalText(50),
  minQty: optionalInt(0, 1_000_000),
  isActive: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => v === true || v === 'true'),
});

export type PartInput = z.infer<typeof partSchema>;
export type PartFormValues = z.input<typeof partSchema>;

export const stockReceiveSchema = z.object({
  partId: requiredPositiveInt('กรุณาเลือกวัสดุ/อะไหล่'),
  locationId: requiredPositiveInt('กรุณาเลือกที่เก็บ'),
  qty: requiredQty('กรุณากรอกจำนวน'),
  unitCost: optionalMoney2,
  reason: optionalText(1000),
});

export type StockReceiveInput = z.infer<typeof stockReceiveSchema>;
export type StockReceiveValues = z.input<typeof stockReceiveSchema>;

export const stockTransferSchema = z
  .object({
    partId: requiredPositiveInt('กรุณาเลือกวัสดุ/อะไหล่'),
    fromLocationId: requiredPositiveInt('กรุณาเลือกที่เก็บต้นทาง'),
    toLocationId: requiredPositiveInt('กรุณาเลือกที่เก็บปลายทาง'),
    qty: requiredQty('กรุณากรอกจำนวน'),
    reason: optionalText(1000),
  })
  .refine((v) => v.fromLocationId !== v.toLocationId, {
    message: 'ที่เก็บต้นทางและปลายทางต้องไม่ใช่ที่เดียวกัน',
    path: ['toLocationId'],
  });

export type StockTransferInput = z.infer<typeof stockTransferSchema>;
export type StockTransferValues = z.input<typeof stockTransferSchema>;

export const stockAdjustSchema = z.object({
  partId: requiredPositiveInt('กรุณาเลือกวัสดุ/อะไหล่'),
  locationId: requiredPositiveInt('กรุณาเลือกที่เก็บ'),
  delta: coerceNumber.refine(
    (v) => Number.isInteger(v) && v !== 0 && v >= -1_000_000 && v <= 1_000_000,
    { message: 'จำนวนต้องเป็นจำนวนเต็มและไม่ใช่ 0' },
  ),
  reason: z
    .string()
    .trim()
    .min(1, 'กรุณาระบุเหตุผลการปรับยอด')
    .max(1000, 'ความยาวต้องไม่เกิน 1000 ตัวอักษร'),
});

export type StockAdjustInput = z.infer<typeof stockAdjustSchema>;
export type StockAdjustValues = z.input<typeof stockAdjustSchema>;

export const claimSchema = z.object({
  claimNo: z
    .string()
    .trim()
    .min(1, 'กรุณากรอกเลขที่เคลม')
    .max(100, 'ความยาวต้องไม่เกิน 100 ตัวอักษร'),
  supplierName: z
    .string()
    .trim()
    .min(1, 'กรุณากรอกชื่อผู้ขาย/ผู้จัดจำหน่าย')
    .max(191, 'ความยาวต้องไม่เกิน 191 ตัวอักษร'),
  partId: requiredPositiveInt('กรุณาเลือกอะไหล่'),
  qty: requiredQty('กรุณากรอกจำนวน'),
  sentAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'กรุณาระบุวันที่ส่งเคลม'),
  note: optionalText(5000),
});

export type ClaimInput = z.infer<typeof claimSchema>;
export type ClaimFormValues = z.input<typeof claimSchema>;

// ─── Loaner Loan (Phase 5, mirror backend) ──────────────────────────────────

export const loanerLoanSchema = z.object({
  assetId:     requiredPositiveInt('กรุณาเลือกครุภัณฑ์ที่ให้ยืม'),
  technicianId: requiredPositiveInt('กรุณาเลือกช่างที่ยืม'),
  dueDate:     optionalDate(),
  notes:       optionalText(1000),
});

export type LoanerLoanInput = z.infer<typeof loanerLoanSchema>;
export type LoanerLoanFormValues = z.input<typeof loanerLoanSchema>;

export const loanerReturnSchema = z.object({
  notes: optionalText(1000),
});

export type LoanerReturnInput = z.infer<typeof loanerReturnSchema>;
export type LoanerReturnFormValues = z.input<typeof loanerReturnSchema>;

// ─── Job stock use / return (Phase 4, mirror backend src/lib/schemas.ts) ──────

export const stockUseSchema = z.object({
  partId:     requiredPositiveInt('กรุณาเลือกวัสดุ/อะไหล่'),
  locationId: requiredPositiveInt('กรุณาเลือกที่เก็บ'),
  qty:        requiredQty('กรุณากรอกจำนวน'),
  reason:     optionalText(1000),
});

export type StockUseInput = z.infer<typeof stockUseSchema>;
export type StockUseValues = z.input<typeof stockUseSchema>;

export const stockReturnSchema = z.object({
  partId:     requiredPositiveInt('กรุณาเลือกวัสดุ/อะไหล่'),
  locationId: requiredPositiveInt('กรุณาเลือกที่เก็บ'),
  qty:        requiredQty('กรุณากรอกจำนวน'),
  unitCost:   optionalMoney2,
  reason:     optionalText(1000),
});

export type StockReturnInput = z.infer<typeof stockReturnSchema>;
export type StockReturnValues = z.input<typeof stockReturnSchema>;
