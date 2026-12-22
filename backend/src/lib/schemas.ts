/**
 * schemas.ts — Zod validation schemas for all API routes
 * (ported from express-app/src/schemas/index.js)
 */
import { z } from 'zod';
import { GRANTABLE_PERMISSIONS } from './rbac';
import { ASSET_TYPES, MAX_PAGE_COUNTER, PART_KINDS, CLAIM_STATUSES, LOANER_STATUSES } from './constants';

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const loginSchema = z.object({
  email:    z.string().email('Invalid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

// Self-registration is TECHNICIAN-only; the `role` field was intentionally
// removed so a public caller cannot escalate to ADMIN (use /api/users instead).
export const registerSchema = z.object({
  email:    z.string().email(),
  password: z.string().min(6),
  name:     z.string().min(1).max(100).optional(),
});

// ─── Assets ───────────────────────────────────────────────────────────────────
export const createAssetSchema = z.object({
  type:         z.enum(ASSET_TYPES),
  brand:        z.string().max(200).optional().nullable(),
  model:        z.string().max(200).optional().nullable(),
  assetTag:     z.string().max(50).optional().nullable(),
  serialNumber: z.string().max(100).optional().nullable(),
  locationId:   z.number().int().positive().optional().nullable(),
  customerId:   z.number().int().positive().optional().nullable(),
  contractId:   z.number().int().positive().optional().nullable(),
  cpu:          z.string().max(200).optional().nullable(),
  ramGb:        z.number().int().min(1).max(1024).optional().nullable(),
  storageType:  z.string().max(50).optional().nullable(),
  storageGb:    z.number().int().min(1).max(100_000).optional().nullable(),
  purchaseDate: z.string().datetime({ offset: true }).optional().nullable()
                .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable()),
});

export const updateAssetSchema = createAssetSchema.partial();

// ─── Customers & contracts ──────────────────────────────────────────────────
export const createCustomerSchema = z.object({
  name:        z.string().trim().min(1).max(191),
  contactName: z.string().max(191).optional().nullable(),
  phone:       z.string().max(191).optional().nullable(),
  email:       z.string().email().optional().nullable(),
  isActive:    z.boolean().optional().default(true),
  notes:       z.string().max(5000).optional().nullable(),
});

export const updateCustomerSchema = createCustomerSchema.partial();

const contractDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD');

export const createContractSchema = z.object({
  customerId:  z.number().int().positive(),
  name:        z.string().trim().min(1).max(191),
  startDate:   contractDateSchema,
  endDate:     contractDateSchema.optional().nullable(),
  description: z.string().max(5000).optional().nullable(),
  contractedQty: z.number().int().min(0).max(100000).optional().nullable(),
}).refine((value) => !value.endDate || value.endDate >= value.startDate, {
  message: 'endDate must be on or after startDate',
  path: ['endDate'],
});

export const updateContractSchema = z.object({
  customerId:  z.number().int().positive().optional(),
  name:        z.string().trim().min(1).max(191).optional(),
  startDate:   contractDateSchema.optional(),
  endDate:     contractDateSchema.optional().nullable(),
  description: z.string().max(5000).optional().nullable(),
  contractedQty: z.number().int().min(0).max(100000).optional().nullable(),
}).refine((value) => !value.startDate || !value.endDate || value.endDate >= value.startDate, {
  message: 'endDate must be on or after startDate',
  path: ['endDate'],
});

// ─── Contract rates (price per page history) ──────────────────────────────────
const money4Schema = z.number().finite().min(0).max(99_999_999.9999).refine((v) => /^\d{1,8}(?:\.\d{1,4})?$/.test(String(v)), 'amount supports at most 4 decimal places');

export const createContractRateSchema = z.object({
  pricePerPageBw: money4Schema,
  pricePerPageColor: money4Schema,
  effectiveFrom: contractDateSchema,
  effectiveTo: contractDateSchema.optional().nullable(),
}).refine((v) => !v.effectiveTo || v.effectiveTo >= v.effectiveFrom, { message: 'effectiveTo must be on or after effectiveFrom', path: ['effectiveTo'] });

export const updateContractRateSchema = z.object({
  pricePerPageBw: money4Schema.optional(),
  pricePerPageColor: money4Schema.optional(),
  effectiveFrom: contractDateSchema.optional(),
  effectiveTo: contractDateSchema.optional().nullable(),
}).refine((v) => !v.effectiveFrom || !v.effectiveTo || v.effectiveTo >= v.effectiveFrom, { message: 'effectiveTo must be on or after effectiveFrom', path: ['effectiveTo'] });

// ─── Maintenance ──────────────────────────────────────────────────────────────
export const createMaintenanceSchema = z.object({
  assetId:         z.number({ error: 'assetId required' }).int().positive(),
  issueDetails:    z.string().min(1, 'issueDetails required').max(2000),
  requesterName:   z.string().max(191).optional().nullable(),
  requesterContact: z.string().max(191).optional().nullable(),
  partsRequested:  z.string().max(1000).optional().nullable(),
});

const maintenanceCostSchema = z.number()
  .finite()
  .min(0)
  .max(9_999_999_999.99)
  .refine(
    (value) => /^\d{1,10}(?:\.\d{1,2})?$/.test(String(value)),
    'cost supports at most 2 decimal places',
  );

export const completeMaintenanceSchema = z.object({
  repairDetails:     z.string().min(1, 'repairDetails required').max(5000),
  symptom:           z.string().max(500).optional().nullable(),
  partReplacedAt:    z.string().optional().nullable(),
  totalPageAtRepair: z.number().int().min(0).optional().nullable(),
  cost:              maintenanceCostSchema.optional().nullable(),
  usedLoaner:        z.boolean().optional().default(false),
  loanerAssetId:     z.number().int().positive().optional().nullable(),
  loanerPageStart:   z.number().int().min(0).optional().nullable(),
  loanerPageEnd:     z.number().int().min(0).optional().nullable(),
});

export const reviewMaintenanceSchema = z.object({
  approved:    z.boolean({ error: 'approved (boolean) required' }),
  reviewNotes: z.string().max(1000).optional().nullable(),
});

export const addComponentSchema = z.object({
  part:     z.string().min(1).max(200),
  quantity: z.number().int().min(1).max(9999),
});

export const updateRepairDetailsSchema = z.object({
  symptom:           z.string().max(500).optional().nullable(),
  partReplacedAt:    z.string().optional().nullable(),
  totalPageAtRepair: z.number().int().min(0).optional().nullable(),
  repairDetails:     z.string().max(5000).optional().nullable(),
  cost:              maintenanceCostSchema.optional().nullable(),
  usedLoaner:        z.boolean().optional(),
  loanerAssetId:     z.number().int().positive().optional().nullable(),
  loanerPageStart:   z.number().int().min(0).optional().nullable(),
  loanerPageEnd:     z.number().int().min(0).optional().nullable(),
});

export const addMaintenanceImageSchema = z.object({
  imageData: z.string().min(1).max(7_000_100),
  caption: z.string().max(191).optional().nullable(),
});

export const deleteMaintenanceImageSchema = z.object({
  imageId: z.coerce.number().int().positive(),
});

// ─── Locations ────────────────────────────────────────────────────────────────
export const createLocationSchema = z.object({
  name:       z.string().min(1, 'name required').max(200),
  customerId: z.number().int().positive().optional().nullable(),
});

export const updateLocationSchema = createLocationSchema;

// ─── Users ────────────────────────────────────────────────────────────────────
export const createUserSchema = z.object({
  name:         z.string().min(1).max(100),
  email:        z.string().email(),
  password:     z.string().min(6),
  role:         z.enum(['ADMIN', 'TECHNICIAN']).optional().default('TECHNICIAN'),
  primarySkill: z.string().max(200).optional().nullable(),
});

export const updateUserSchema = z.object({
  name:         z.string().min(1).max(100).optional(),
  primarySkill: z.string().max(200).optional().nullable(),
});

export const grantPermissionSchema = z.object({
  permission: z.enum(GRANTABLE_PERMISSIONS),
});

// ─── Import (BRAdmin) ─────────────────────────────────────────────────────────
// Query options for POST /api/import/bradmin* — `preview=1` analyses without
// writing; `recordedAt` overrides the PageCounterLog timestamp (ISO date-time or
// YYYY-MM-DD).
export const bradminImportQuerySchema = z.object({
  preview: z.string().optional(),
  recordedAt: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'recordedAt must be a valid date')
    .optional(),
});

// ─── Page counters (manual entry, Phase 2.4) ──────────────────────────────────
const pageCountSchema = z.number().int().min(0).max(MAX_PAGE_COUNTER);
const recordedAtSchema = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'recordedAt must be a valid date')
  .optional();

export const createPageCounterSchema = z.object({
  total:         pageCountSchema,
  totalBw:       pageCountSchema.optional(),
  totalColor:    pageCountSchema.optional(),
  recordedAt:    recordedAtSchema,
  maintenanceId: z.number().int().positive().optional().nullable(),
});

export const updatePageCounterSchema = z
  .object({
    total:         pageCountSchema.optional(),
    totalBw:       pageCountSchema.optional(),
    totalColor:    pageCountSchema.optional(),
    recordedAt:    recordedAtSchema,
    maintenanceId: z.number().int().positive().optional().nullable(),
  })
  .refine(
    (v) => v.total !== undefined || v.totalBw !== undefined || v.totalColor !== undefined
      || v.recordedAt !== undefined || v.maintenanceId !== undefined,
    { message: 'at least one field is required' },
  );

// ─── API tokens (machine-to-machine) ──────────────────────────────────────────
export const createApiTokenSchema = z.object({
  name:          z.string().min(1, 'name required').max(100),
  userId:        z.number().int().positive().optional(),
  expiresInDays: z.number().int().positive().max(3650).optional().nullable(),
});

// ─── Stock (Phase 3) ──────────────────────────────────────────────────────────

/** Money with at most 2 decimals — used for FIFO lot unit cost and prices. */
const money2Schema = z
  .number()
  .finite()
  .min(0)
  .max(99_999_999.99)
  .refine((v) => /^\d{1,8}(?:\.\d{1,2})?$/.test(String(v)), 'supports at most 2 decimal places');

const isoDateSchema = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'must be a valid date');

/** Non-negative stock quantity. */
const qtySchema = z.number().int().min(1).max(1_000_000);

export const createPartSchema = z.object({
  code:     z.string().trim().min(1, 'code required').max(50),
  name:     z.string().trim().min(1, 'name required').max(191),
  kind:     z.enum(PART_KINDS),
  unit:     z.string().trim().min(1).max(50).optional().default('ชิ้น'),
  minQty:   z.number().int().min(0).max(1_000_000).optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

export const updatePartSchema = createPartSchema.partial();

// Technician storage: one location per user (unique userId); type is fixed in the route.
export const createStockLocationSchema = z.object({
  name:   z.string().trim().min(1, 'name required').max(191),
  userId: z.number().int().positive(),
});

export const stockReceiveSchema = z.object({
  partId:        z.number().int().positive(),
  locationId:    z.number().int().positive(),
  qty:           qtySchema,
  unitCost:      money2Schema.optional().nullable(),
  reason:        z.string().max(1000).optional().nullable(),
  maintenanceId: z.number().int().positive().optional().nullable(),
});

export const stockTransferSchema = z
  .object({
    partId:         z.number().int().positive(),
    fromLocationId: z.number().int().positive(),
    toLocationId:   z.number().int().positive(),
    qty:            qtySchema,
    reason:         z.string().max(1000).optional().nullable(),
  })
  .refine((v) => v.fromLocationId !== v.toLocationId, {
    message: 'fromLocationId and toLocationId must differ',
    path: ['toLocationId'],
  });

export const stockAdjustSchema = z.object({
  partId:     z.number().int().positive(),
  locationId: z.number().int().positive(),
  delta:      z.number().int().min(-1_000_000).max(1_000_000).refine((v) => v !== 0, 'delta must not be zero'),
  reason:     z.string().trim().min(1, 'reason required').max(1000),
});

export const createClaimSchema = z.object({
  claimNo:      z.string().trim().min(1, 'claimNo required').max(100),
  supplierName: z.string().trim().min(1, 'supplierName required').max(191),
  partId:       z.number().int().positive(),
  qty:          qtySchema,
  sentAt:       isoDateSchema,
  note:         z.string().max(5000).optional().nullable(),
});

// ─── Job stock use / return (Phase 4) ───────────────────────────────────────

export const stockUseSchema = z.object({
  partId:     z.number().int().positive(),
  locationId: z.number().int().positive(),
  qty:        qtySchema,
  reason:     z.string().max(1000).optional().nullable(),
});

export const stockReturnSchema = z.object({
  partId:     z.number().int().positive(),
  locationId: z.number().int().positive(),
  qty:        qtySchema,
  unitCost:   money2Schema.optional().nullable(),
  reason:     z.string().max(1000).optional().nullable(),
});

export const updateClaimSchema = z
  .object({
    status:     z.enum(CLAIM_STATUSES).optional(),
    receivedAt: isoDateSchema.optional().nullable(),
    note:       z.string().max(5000).optional().nullable(),
  })
  .refine(
    (v) => v.status !== undefined || v.receivedAt !== undefined || v.note !== undefined,
    { message: 'at least one field is required' },
  );

// ─── Loaner Loan (Phase 5) ──────────────────────────────────────────────────

export const createLoanerLoanSchema = z.object({
  assetId:      z.number().int().positive(),
  technicianId: z.number().int().positive(),
  dueDate:      isoDateSchema.optional().nullable(),
  notes:        z.string().max(5000).optional().nullable(),
});

export const updateLoanerLoanSchema = z.object({
  dueDate:  isoDateSchema.optional().nullable(),
  notes:    z.string().max(5000).optional().nullable(),
  status:   z.enum(LOANER_STATUSES).optional(),
}).refine(
  (v) => v.dueDate !== undefined || v.notes !== undefined || v.status !== undefined,
  { message: 'at least one field is required' },
);

export const returnLoanerLoanSchema = z.object({
  notes: z.string().max(5000).optional().nullable(),
});
