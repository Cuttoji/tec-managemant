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

/** Session max age in seconds (8 hours) — used by NextAuth. */
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

/** Valid asset types. */
export const ASSET_TYPES = ['PRINTER', 'COMPUTER', 'SCANNER', 'OTHER'] as const;

/** Valid maintenance statuses. */
export const MAINTENANCE_STATUSES = ['OPEN', 'IN_PROGRESS', 'COMPLETED', 'REVIEWED'] as const;
