// ─── Types mirror จากสัญญา API (SPEC.md §6) — ไม่ import จาก backend โดยตรง ───

export type Role = 'ADMIN' | 'TECHNICIAN';

export type AssetType = 'PRINTER' | 'COMPUTER' | 'SCANNER' | 'OTHER';

export type MaintenanceStatus =
  | 'OPEN'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'REVIEWED';

export type Permission =
  | 'maintenance:claim'
  | 'maintenance:complete'
  | 'maintenance:edit'
  | 'asset:edit'
  | 'asset:approve'
  | 'asset:retire'
  | 'location:manage'
  | 'user:manage'
  | 'import:run';

// ─── Auth / Session ───────────────────────────────────────────────────────────

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  permissions: string[];
}

export interface Session {
  user: SessionUser;
  expires?: string;
}

// ─── Response พื้นฐาน ──────────────────────────────────────────────────────────

export interface ApiIssue {
  field: string;
  message: string;
}

export interface ApiErrorBody {
  error: string;
  issues?: ApiIssue[];
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

// ─── Resource (โครงพื้นฐาน — ขยายต่อใน milestone ถัดไป) ───────────────────────

export interface Location {
  id: number;
  name: string;
  building: string | null;
  floor: string | null;
  mapImageUrl: string | null;
}

/** Location + จำนวนครุภัณฑ์ (GET /api/locations คืน `_count.assets`) */
export interface LocationWithCount extends Location {
  _count: { assets: number };
}

export interface Asset {
  id: number;
  assetTag: string | null;
  serialNumber: string | null;
  type: AssetType;
  model: string | null;
  locationId: number | null;
  cpu: string | null;
  ramGb: number | null;
  storageType: string | null;
  storageGb: number | null;
  purchaseDate: string | null;
  isActive: boolean;
  needsReview: boolean;
  retiredAt: string | null;
  approvedBy: number | null;
  approvedAt: string | null;
  rejectedBy: number | null;
  rejectedAt: string | null;
  createdAt?: string;
  updatedAt?: string;
  /** relation — มีเมื่อ endpoint include location */
  location?: Location | null;
}

/** บันทึกจำนวนหน้าของเครื่องพิมพ์ (GET /api/assets/[id] → pageCounters) */
export interface PageCounter {
  id: number;
  assetId: number;
  total: number;
  source: string;
  recordedAt: string;
}

/** รายละเอียด asset + relation ที่ GET /api/assets/[id] คืนมา */
export interface AssetDetail extends Asset {
  location?: Location | null;
  pageCounters: PageCounter[];
}

/** ผู้ใช้แบบสรุป (relation dispatcher/technician/reviewer) */
export interface SummaryUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface MaintenanceLog {
  id: number;
  assetId: number;
  dispatcherId: number;
  technicianId: number | null;
  reviewedBy: number | null;
  status: MaintenanceStatus;
  issueDetails: string | null;
  symptom: string | null;
  repairDetails: string | null;
  brand: string | null;
  reviewNotes: string | null;
  usedLoaner: boolean;
  loanerAssetId: number | null;
  loanerPageStart: number | null;
  loanerPageEnd: number | null;
  totalPageAtRepair: number | null;
  partReplacedAt: string | null;
  claimedAt: string | null;
  completedAt: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt?: string;
}

/** บันทึกการใช้อะไหล่ (maintenance components) */
export interface ComponentLog {
  id: number;
  maintenanceId: number;
  part: string;
  quantity: number;
  pageAtReplacement: number | null;
}

/** Maintenance log + relations ที่ GET /api/maintenance/[id] คืนมา (MAINTENANCE_INCLUDE_FULL) */
export interface MaintenanceFull extends MaintenanceLog {
  asset: (Asset & { location: Location | null }) | null;
  dispatcher: SummaryUser | null;
  technician: SummaryUser | null;
  reviewer: SummaryUser | null;
  loanerAsset: Pick<Asset, 'id' | 'assetTag' | 'serialNumber' | 'model'> | null;
  components: ComponentLog[];
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  permissions: string[];
  primarySkill?: string | null;
  createdAt?: string;
}

/** บันทึกการนำเข้า BRAdmin (GET /api/import/logs) — `parsed` เก็บเป็น JSON string */
export interface ImportLog {
  id: number;
  filename: string;
  filePath: string | null;
  parsed: string | null;
  unmatchedCount: number;
  createdBy: number | null;
  createdAt: string;
}

export interface ApiToken {
  id: number;
  name: string;
  prefix: string;
  userId: number;
  isActive: boolean;
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface AssetStats {
  total: number;
  needsReview: number;
  active: number;
  retired: number;
}

export interface MaintenanceStats {
  open: number;
  inProgress: number;
  completed: number;
  reviewed: number;
}

// ─── Query params ─────────────────────────────────────────────────────────────

export interface ListParams {
  page?: number;
  limit?: number;
  q?: string;
  [key: string]: string | number | boolean | undefined;
}
