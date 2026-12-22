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
  | 'customer:manage'
  | 'import:run'
  | 'stock:view'
  | 'stock:manage'
  | 'loaner:manage';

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
  customerId: number | null;
  customer?: Pick<Customer, 'id' | 'name'> | null;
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
  brand: string | null;
  model: string | null;
  locationId: number | null;
  customerId: number | null;
  contractId: number | null;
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
  customer?: Pick<Customer, 'id' | 'name'> | null;
  contract?: Pick<Contract, 'id' | 'name' | 'customerId'> | null;
}

export interface Customer {
  id: number;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  isActive: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerWithCounts extends Customer {
  _count: { assets: number; contracts: number; locations: number };
}

export interface Contract {
  id: number;
  customerId: number;
  name: string;
  startDate: string;
  endDate: string | null;
  description: string | null;
  /** จำนวนเครื่องตามสัญญา (อาจไม่มีข้อมูล = null) */
  contractedQty: number | null;
  createdAt: string;
  updatedAt: string;
  customer?: Pick<Customer, 'id' | 'name' | 'isActive'>;
  _count?: { assets: number };
}

/** ราคาต่อแผ่นของสัญญา (GET/POST/PATCH /api/contracts/[id]/rates) */
export interface ContractRate {
  id: number;
  contractId: number;
  /** ราคามาเป็น string จาก backend */
  pricePerPageBw: string;
  pricePerPageColor: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/** บันทึกจำนวนหน้าของเครื่องพิมพ์ (GET /api/assets/[id] → pageCounters) */
export interface PageCounter {
  id: number;
  assetId: number;
  total: number;
  /** จำนวนหน้าขาวดำ (null สำหรับข้อมูลเก่าที่ยังไม่แยก) */
  totalBw: number | null;
  /** จำนวนหน้าสี (null สำหรับข้อมูลเก่าที่ยังไม่แยก) */
  totalColor: number | null;
  maintenanceId: number | null;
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
  requesterName: string | null;
  requesterContact: string | null;
  symptom: string | null;
  repairDetails: string | null;
  cost: string | null;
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

export interface MaintenanceImage {
  id: number;
  maintenanceId: number;
  url: string;
  caption: string | null;
  createdAt: string;
}

export interface MaintenanceHistoryEntry {
  id: number;
  userId: number | null;
  action: string;
  targetType: string;
  targetId: number;
  before: string | null;
  after: string | null;
  createdAt: string;
  user: Pick<SummaryUser, 'id' | 'name' | 'email' | 'role'> | null;
}

/** Maintenance log + relations ที่ GET /api/maintenance/[id] คืนมา (MAINTENANCE_INCLUDE_FULL) */
export interface MaintenanceFull extends MaintenanceLog {
  asset: (Asset & { location: Location | null }) | null;
  dispatcher: SummaryUser | null;
  technician: SummaryUser | null;
  reviewer: SummaryUser | null;
  loanerAsset: Pick<Asset, 'id' | 'assetTag' | 'serialNumber' | 'model'> | null;
  components: ComponentLog[];
  images?: MaintenanceImage[];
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

// ─── Stock (Phase 3) ──────────────────────────────────────────────────────────

export type PartKind = 'PART' | 'CONSUMABLE';
export type StockLocationType = 'CENTRAL' | 'TECHNICIAN';
export type StockMovementType =
  | 'RECEIVE'
  | 'TRANSFER_OUT'
  | 'TRANSFER_IN'
  | 'ADJUST'
  | 'JOB_USE'
  | 'JOB_RETURN'
  | 'CLAIM_RECEIVE';
export type ClaimStatus = 'PENDING' | 'RECEIVED' | 'REJECTED';

export interface Part {
  id: number;
  code: string;
  name: string;
  kind: PartKind;
  unit: string;
  minQty: number | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/** ผู้ใช้แบบสรุปที่ผูกกับที่เก็บของช่าง */
export interface StockLocationUser {
  id: number;
  name: string;
  email: string;
}

export interface StockLocation {
  id: number;
  name: string;
  type: StockLocationType;
  userId: number | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  user?: StockLocationUser | null;
}

/** ยอดคงเหลือแยกที่เก็บ (GET /api/stock/balances) */
export interface StockBalance {
  id: number;
  partId: number;
  locationId: number;
  qty: number;
  updatedAt: string;
  part: Pick<Part, 'id' | 'code' | 'name' | 'kind' | 'unit' | 'minQty'>;
  location: Pick<StockLocation, 'id' | 'name' | 'type'>;
  /** qty <= part.minQty (คำนวณฝั่ง backend) */
  isLow: boolean;
}

/** สมุดเคลื่อนไหวสต็อก (GET /api/stock/movements) */
export interface StockMovement {
  id: number;
  type: StockMovementType;
  partId: number;
  locationId: number;
  /** signed change (+เข้า / −ออก) */
  qty: number;
  balanceAfter: number;
  unitCost: string | null;
  lotId: number | null;
  maintenanceId: number | null;
  transferGroupId: string | null;
  reason: string | null;
  createdBy: number;
  createdAt: string;
  part: Pick<Part, 'id' | 'code' | 'name' | 'kind' | 'unit'>;
  location: Pick<StockLocation, 'id' | 'name' | 'type'>;
  createdByUser: StockLocationUser;
}

/** รายการคลังกลางที่ต่ำกว่าเกณฑ์ (GET /api/stock/low) */
export interface LowStockItem {
  partId: number;
  qty: number;
  minQty: number;
  shortfall: number;
  part: Pick<Part, 'id' | 'code' | 'name' | 'kind' | 'unit' | 'minQty'>;
}

/** บันทึกการเคลม (GET/POST /api/claims) */
export interface ClaimRecord {
  id: number;
  claimNo: string;
  supplierName: string;
  partId: number;
  qty: number;
  sentAt: string;
  receivedAt: string | null;
  status: ClaimStatus;
  note: string | null;
  createdBy: number;
  createdAt: string;
  updatedAt?: string;
  part: Pick<Part, 'id' | 'code' | 'name' | 'kind' | 'unit'>;
  createdByUser: StockLocationUser;
}

// ─── Query params ─────────────────────────────────────────────────────────────

export interface ListParams {
  page?: number;
  limit?: number;
  q?: string;
  [key: string]: string | number | boolean | undefined;
}

// ─── Reports (Phase 6) ──────────────────────────────────────────────────────

export interface ReportSummary {
  assets: {
    total: number;
    needsReview: number;
    active: number;
    retired: number;
  };
  maintenance: {
    open: number;
    inProgress: number;
    completed: number;
    reviewed: number;
  };
  stock: {
    totalParts: number;
    lowStockCount: number;
  };
  loaner: {
    total: number;
    loaned: number;
    returned: number;
    overdue: number;
  };
  generatedAt: string;
}

// ─── Loaner Loan (Phase 5) ──────────────────────────────────────────────────

export type LoanerStatus = 'LOANED' | 'RETURNED' | 'OVERDUE';

export interface LoanerLoan {
  id: number;
  assetId: number;
  asset: Pick<Asset, 'id' | 'assetTag' | 'serialNumber' | 'model' | 'type'>;
  technicianId: number;
  technician: Pick<User, 'id' | 'name' | 'email'>;
  loanedAt: string;
  dueDate: string | null;
  returnedAt: string | null;
  status: LoanerStatus;
  notes: string | null;
  createdBy: number;
  createdByUser: Pick<User, 'id' | 'name' | 'email'>;
  createdAt: string;
  updatedAt: string;
}

/** สรุปยอดสำหรับหน้า dashboard loaner */
export interface LoanerStats {
  total: number;
  loaned: number;
  returned: number;
  overdue: number;
}
