/**
 * constants.ts — application-level constants shared across routes and lib.
 */

/** Maintenance log full include — used by multiple routes. */
export const MAINTENANCE_INCLUDE_FULL = {
  asset:       { include: { location: true } },
  dispatcher:  { select: { id: true, name: true, email: true, role: true } },
  technician:  { select: { id: true, name: true, email: true, role: true } },
  reviewer:    { select: { id: true, name: true, email: true, role: true } },
  loanerAsset: { select: { id: true, assetTag: true, serialNumber: true, model: true } },
  components:  true,
} as const;

/** Detail include only — prevents large image data URLs from bloating list responses. */
export const MAINTENANCE_INCLUDE_DETAIL = {
  ...MAINTENANCE_INCLUDE_FULL,
  images: { orderBy: { createdAt: 'asc' } },
} as const;

/** Session max age in seconds (8 hours) — used by NextAuth. */
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

/**
 * Upper bound for a single page-counter reading. Guards against values that are
 * obviously mistyped (e.g. hundreds of millions). Override with the
 * `MAX_PAGE_COUNTER` env var; falls back to 10,000,000 when unset or invalid.
 */
export const MAX_PAGE_COUNTER = (() => {
  const n = Number(process.env.MAX_PAGE_COUNTER);
  return Number.isInteger(n) && n > 0 ? n : 10_000_000;
})();

/** Valid asset types. */
export const ASSET_TYPES = ['PRINTER', 'COMPUTER', 'SCANNER', 'OTHER'] as const;

/** Valid maintenance statuses. */
export const MAINTENANCE_STATUSES = ['OPEN', 'IN_PROGRESS', 'COMPLETED', 'REVIEWED'] as const;

// ─── Stock (Phase 3) ──────────────────────────────────────────────────────────

/** Part categories: PART = อะไหล่เคลม / CONSUMABLE = วัสดุสิ้นเปลือง (FIFO cost). */
export const PART_KINDS = ['PART', 'CONSUMABLE'] as const;

/** Stock location kinds. Exactly one CENTRAL (central warehouse) exists. */
export const STOCK_LOCATION_TYPES = ['CENTRAL', 'TECHNICIAN'] as const;

/** Movement ledger types. Phase 3 uses RECEIVE, TRANSFER_IN/OUT, ADJUST, CLAIM_RECEIVE. */
export const STOCK_MOVEMENT_TYPES = [
  'RECEIVE',
  'TRANSFER_OUT',
  'TRANSFER_IN',
  'ADJUST',
  'JOB_USE',
  'JOB_RETURN',
  'CLAIM_RECEIVE',
] as const;

/** Supplier claim lifecycle. */
export const CLAIM_STATUSES = ['PENDING', 'RECEIVED', 'REJECTED'] as const;

/** Loaner loan lifecycle. */
export const LOANER_STATUSES = ['LOANED', 'RETURNED', 'OVERDUE'] as const;
