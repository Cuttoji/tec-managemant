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
  model: optionalText(200),
  assetTag: optionalText(50),
  serialNumber: optionalText(100),
  locationId: optionalInt(1, 2147483647),
  cpu: optionalText(200),
  ramGb: optionalInt(1, 1024),
  storageType: optionalText(50),
  storageGb: optionalInt(1, 100000),
  purchaseDate: optionalDate(),
});

export type AssetInput = z.infer<typeof assetSchema>;
/** ค่าที่ form รับเข้ามา (ก่อน transform) — ใช้กับ react-hook-form */
export type AssetFormValues = z.input<typeof assetSchema>;

// ─── Maintenance (mirror backend/src/lib/schemas.ts) ──────────────────────────

export const MAINTENANCE_STATUSES = ['OPEN', 'IN_PROGRESS', 'COMPLETED', 'REVIEWED'] as const;

/** รับค่าจาก input/select (string) หรือค่าที่ setValue (number) แล้วแปลงเป็นตัวเลข */
const coerceNumber = z
  .union([z.string(), z.number()])
  .transform((v) => (v === '' ? Number.NaN : Number(v)));

/** จำนวนเต็มที่ต้องระบุ (ว่าง/ไม่ใช่ตัวเลข = error) */
const requiredInt = (min: number, max: number, message: string) =>
  coerceNumber.refine((v) => Number.isInteger(v) && v >= min && v <= max, { message });

/** จำนวนเต็มแบบไม่ระบุก็ได้ (ว่าง = ไม่ส่ง) */
const maintenanceOptionalInt = (min: number, max: number) =>
  z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => (v === '' || v === undefined ? undefined : Number(v)))
    .refine((v) => v === undefined || (Number.isInteger(v) && v >= min && v <= max), {
      message: `ต้องอยู่ระหว่าง ${min} ถึง ${max}`,
    });

/** assetId จาก select (required positive int) */
const requiredAssetId = requiredInt(1, 2147483647, 'กรุณาเลือกครุภัณฑ์');

export const maintenanceCreateSchema = z.object({
  assetId: requiredAssetId,
  issueDetails: z
    .string()
    .min(1, 'กรุณากรอกรายละเอียดอาการ')
    .max(2000, 'ความยาวต้องไม่เกิน 2000 ตัวอักษร'),
});

export type MaintenanceCreateInput = z.infer<typeof maintenanceCreateSchema>;
export type MaintenanceCreateValues = z.input<typeof maintenanceCreateSchema>;

/** ฟิลด์รายละเอียดการซ่อม — ใช้ร่วมกับ complete/edit */
const repairDetailsFields = {
  symptom: optionalText(500),
  partReplacedAt: optionalDate(),
  brand: optionalText(200),
  totalPageAtRepair: maintenanceOptionalInt(0, 2147483647),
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
export const GRANTABLE_PERMISSIONS = ['asset:edit', 'location:manage'] as const;

/** permission พื้นฐานของ TECHNICIAN — backend ไม่อนุญาตให้เพิกถอน */
export const DEFAULT_TECHNICIAN_PERMISSIONS = [
  'maintenance:claim',
  'maintenance:complete',
  'maintenance:edit',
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
