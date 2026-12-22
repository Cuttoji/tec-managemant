# SPEC.md — Tec Manage (Full-stack Web · เฟส backend)

> เอกสารนี้เป็นสัญญากลางของโปรเจกต์ เจ้าของไฟล์: **Planner**
> อัปเดตล่าสุด: 2026-12-19 (ปิด Phase 3)
> เอกสารที่เกี่ยวข้อง: [DECISIONS.md](backend/DECISIONS.md), [AGENTS.md](backend/AGENTS.md), [HANDOFF.md](HANDOFF.md), [FRONTEND_SPEC.md](FRONTEND_SPEC.md) (แผนเฟส frontend)
> หมายเหตุความถูกต้อง: เนื้อหาในไฟล์นี้สรุปจาก **โค้ดจริงใน repo ณ วันที่อัปเดต** เท่านั้น จุดที่ยังไม่ได้ตรวจจะระบุว่า "ต้องยืนยันในรอบ 1" ไม่เดา
>
> **สถานะโปรเจกต์**: **Tec Manage** เป็นโปรเจกต์ **full-stack web** (Next.js) สำหรับบริหารจัดการครุภัณฑ์/งานซ่อม มี `backend/` สำหรับ API + auth + DB และ `frontend/` สำหรับ UI ใน repo เดียวกัน; งานปรับปรุงตาม TASKS.md กำลังดำเนินการเป็น Phase

---

## 1. เป้าหมาย (Goals)

**เป้าหมายปลายทาง**: สร้าง **เว็บแอป full-stack (Next.js)** ชื่อ **Tec Manage** สำหรับบริหารจัดการครุภัณฑ์ (asset) และงานซ่อมบำรุง (maintenance) ให้พนักงานในองค์กร (ADMIN / ช่าง TECHNICIAN) ใช้งานผ่าน **UI** และเปิดให้ระบบภายนอก (mobile / ระบบอื่น) เชื่อมผ่าน **API** ได้

**เป้าหมายของระบบ**

1. ทำให้ **API สมบูรณ์และเชื่อถือได้** เป็นฐานให้ทั้ง frontend ของเราเองและ client ภายนอก (mobile / Postman / ระบบอื่น) มาเชื่อม
2. **ความถูกต้อง**: ทุก endpoint ต้องมี auth + permission ที่ถูกต้อง, validation ครบ, สถานะ/รหัสตอบกลับตรงสัญญา
3. **ความปลอดภัย**: ปิดช่องโหว่ที่รู้ (ดู §12), ไม่มี secret ในโค้ด/history, audit log ครบ
4. **ทดสอบได้**: มี automated test ครอบ endpoint หลัก และรันซ้ำได้ในเครื่องใหม่
5. **พร้อมต่อยอดเป็น full-stack**: สัญญา API (§6) นิ่งและครบพอให้ทีม frontend สร้าง UI ต่อในเฟสถัดไปได้ทันที

## 2. ขอบเขต / ไม่ทำ (Scope / Non-goals)

> **ผลลัพธ์ปลายทางของโปรเจกต์คือเว็บแอป full-stack**; ตารางนี้เทียบขอบเขตตาม Phase ใน TASKS.md

| ทำ (ตาม Phase ปัจจุบัน) | ไม่ทำ / พักไว้ |
| --- | --- |
| ปรับ backend API, schema, permission, tests และ UI ที่เกี่ยวข้องตาม Phase | แจ้งเตือน LINE/Email/ในแอป (Phase 5 ของ TASKS.md) — พักไว้ |
| ทำ migration/seed ให้ reproducible และอัปเดตเอกสาร | rating, priority และ rate limit ตามข้อตกลง |
| ตรวจคุณภาพ backend และ frontend แยก workspace | งานที่ไม่ได้ระบุใน Phase ปัจจุบัน |

สัญญา API อยู่ใน §6; สัญญา UI/test IDs อยู่ใน [FRONTEND_SPEC.md](FRONTEND_SPEC.md)

## 3. สถาปัตยกรรม & Stack

```mermaid
flowchart LR
  C["Client ภายนอก<br/>(mobile / Postman / ระบบอื่น)"] -->|HTTP: cookie session หรือ Bearer token| R["Next.js Route Handlers<br/>backend/src/app/api/**"]
  R --> H["lib/apiAuth.ts (authz)<br/>lib/apiResponse.ts (handle/ok/err)"]
  H --> DB["lib/db.ts (Prisma)"]
  DB --> M[("MySQL :3002")]
  R -.-> MW["proxy.ts<br/>กันทุก route ยกเว้น api/auth, api/health"]
  R --> AU["lib/apiResponse.writeAudit<br/>-> AuditLog"]
  style R fill:#c8e6c9,color:#1a5e20
  style H fill:#bbdefb,color:#0d47a1
  style MW fill:#fff3e0,color:#e65100
```

- Runtime: Next.js `^16.3.5` (ติดตั้งจริง 16.4.6) (App Router, Turbopack), Node 18+
- React: `react`/`react-dom` `^19.0.0` (อัปจาก 18 เมื่อ 2026-12-03)
- DB: MySQL (Prisma `provider = "mysql"`), พอร์ต dev `3002`
- Auth: NextAuth v5 (`next-auth@^5.0.0-beta.19`), Credentials provider, session strategy = JWT
- Validation: zod `^4.6.7` (`lib/schemas.ts`)
- Test: Vitest `^5.1.2` (`backend/vitest.config.mts`)

## 4. รายการไฟล์ + เจ้าของ

### 4.1 เอกสาร (Planner เป็นเจ้าของ)

| ไฟล์ | เจ้าของ |
| --- | --- |
| `SPEC.md` (root) | Planner |
| `backend/DECISIONS.md` | Planner |
| `backend/AGENTS.md` | Planner |

### 4.2 โค้ด backend (เจ้าของตามกลุ่ม)

| ไฟล์ / โฟลเดอร์ | เจ้าของ agent | หมายเหตุ |
| --- | --- | --- |
| `backend/src/lib/auth.ts`, `backend/src/proxy.ts`, `backend/src/app/api/auth/**`, `backend/src/lib/apiAuth.ts`, `backend/src/lib/apiToken.ts`, `backend/src/app/api/tokens/**` | **Backend-Auth** | auth + session + proxy + register + API token (machine-to-machine) |
| `backend/src/app/api/{assets,maintenance,locations,customers,contracts,users,import}/**`, `backend/src/lib/{schemas,rbac,apiResponse,audit,customerContract,bradminParser,bradminCsvParser,constants}.ts` | **Backend-Core** | ตรรกะธุรกิจ + validation + RBAC (+ helper `requireIntParam`/`parsePagination` ใน `apiResponse.ts`, ค่าคงที่ร่วมใน `constants.ts`, ตรวจความสอดคล้อง customer/contract/location ใน `customerContract.ts`) |
| `backend/prisma/**`, `backend/src/lib/db.ts` | **Backend-Data** | schema, migration, seed, Prisma client, env |
| `backend/tests/**`, `backend/vitest.config.mts` | **QA Reviewer** | test harness + test ของ API |
| ~~`backend/src/features/**`~~ | **ลบแล้ว (2026-12-02)** | ตรวจแล้วว่าเป็น **dead code** — ลบทั้งโฟลเดอร์ ดู §12.1 |

> กฎเหล็ก: 1 ไฟล์ มีเจ้าของเดียว ห้ามแก้ทับ ถ้าจำเป็นต้องแก้ไฟล์คนอื่น ให้รายงาน Planner

## 5. รูปแบบข้อมูล (Data schema)

อ้างอิงจริง: [backend/prisma/schema.prisma](backend/prisma/schema.prisma)

| Model | ฟิลด์สำคัญ | unique / index |
| --- | --- | --- |
| `User` | `id, name, email, passwordHash, role, primarySkill, isActive, lineUserId` | unique `email`, `lineUserId` |
| `UserPermission` | `userId, permission, grantedBy, grantedAt` | unique `[userId, permission]` |
| `Location` | `id, name, building, floor, mapImageUrl, customerId` | index `customerId` |
| `Customer` | `id, name, contactName, phone, email, isActive, notes` | index `name`,`isActive` |
| `Contract` | `id, customerId, name, startDate, endDate, description, contractedQty` | index `customerId`,`[startDate,endDate]` |
| `ContractRate` | `contractId, pricePerPageBw, pricePerPageColor, effectiveFrom, effectiveTo` (Decimal 12,4) | index `[contractId, effectiveFrom]`; cascade delete |
| `BillingPeriod` | `contractId, label, startDate, endDate` | index `[contractId, startDate]`; cascade delete |
| `Asset` | `assetTag, serialNumber, type, model, locationId, isActive, needsReview, retiredAt, approvedBy/At, rejectedBy/At, cpu/ramGb/storage*` | unique `assetTag`, `serialNumber`; index `[type,isActive]`,`locationId`,`needsReview` |
| `AssetImage` | `assetId, url, caption, sortOrder` | index `assetId` (onDelete Cascade) |
| `PageCounterLog` | `assetId, total, totalBw?, totalColor?, maintenanceId?, source, recordedAt` | index `[assetId, recordedAt]` |
| `MaintenanceLog` | `assetId, dispatcherId, technicianId, reviewedBy, issueDetails, requesterName, requesterContact, symptom, repairDetails, cost Decimal(12,2), status, usedLoaner, loanerAssetId, loanerPageStart/End, totalPageAtRepair, partReplacedAt, claimedAt/completedAt/reviewedAt` | index `status`,`[assetId,status]`,`[technicianId,status]`,`createdAt` |
| `MaintenanceImage` | `maintenanceId, url, caption, createdAt` | index `maintenanceId`; cascade delete; `url` is LONGTEXT |
| `ComponentLog` | `maintenanceId, part, quantity, pageAtReplacement` | index `maintenanceId` (Cascade) |
| `Part` | `id, code, name, kind, unit, minQty?, isActive` | unique `code`; index `[kind,isActive]` |
| `StockLocation` | `id, name, type, userId?, isActive` | unique `userId`; index `[type,isActive]`; มี `CENTRAL` แห่งเดียว (สร้างใน seed:base) |
| `StockBalance` | `partId, locationId, qty, updatedAt` | unique `[partId,locationId]`; index `locationId` |
| `StockLot` | `partId, locationId, receivedAt, qtyRemaining, unitCost Decimal(12,2), sourceLotId?` | index `[partId,locationId,receivedAt]`,`sourceLotId`; ใช้คิดต้นทุน FIFO |
| `StockMovement` | `type, partId, locationId, qty, balanceAfter, unitCost?, lotId?, maintenanceId?, transferGroupId?, reason?, createdBy, createdAt` | index `[partId,createdAt]`,`[locationId,createdAt]`,`transferGroupId`; **สมุดเคลื่อนไหว ห้ามแก้/ลบ** |
| `ClaimRecord` | `claimNo, supplierName, partId, qty, sentAt, receivedAt?, status, note?, createdBy` | index `status`,`partId`; เฉพาะ `Part.kind = PART` |
| `LoanerLoan` | `assetId, technicianId, loanedAt, dueDate?, returnedAt?, status, notes?, createdBy, createdAt, updatedAt` | index `assetId`,`technicianId`,`status`; FK assetId → `Asset`, technicianId/createdBy → `User` (Phase 5) |
| `ImportLog` | `filename, filePath, parsed, unmatchedCount, createdBy` | — |
| `AuditLog` | `userId, action, targetType, targetId, before, after, ip, userAgent` | index `[targetType,targetId]`,`userId`,`createdAt` |
| `ApiToken` | `name, tokenHash, prefix, userId, isActive, lastUsedAt, expiresAt, createdAt` | unique `tokenHash`; index `userId` |

**ค่าคงที่ระดับแอป (app-layer string, ไม่ใช่ native enum)**

- `Role`: `ADMIN` | `TECHNICIAN`
- `AssetType`: `PRINTER` | `COMPUTER` | `SCANNER` | `OTHER`
- `MaintenanceStatus`: `OPEN` → `IN_PROGRESS` → `COMPLETED` → `REVIEWED` (reject จาก COMPLETED → กลับ OPEN)
- `PartKind`: `PART` (อะไหล่เคลม) | `CONSUMABLE` (toner/drum — คิดต้นทุน FIFO)
- `StockLocationType`: `CENTRAL` | `TECHNICIAN`
- `StockMovementType`: `RECEIVE` | `TRANSFER_OUT` | `TRANSFER_IN` | `ADJUST` | `JOB_USE` | `JOB_RETURN` | `CLAIM_RECEIVE` (Phase 3 ใช้ RECEIVE/TRANSFER_*/ADJUST/CLAIM_RECEIVE; JOB_* เพิ่มใน Phase 4 — ผูกใบงานกับสต็อก)
- `ClaimStatus`: `PENDING` → `RECEIVED` | `REJECTED`

## 6. สัญญา API

### 6.1 สัญญากลาง (ต้องใช้ทุก endpoint)

Response สำเร็จ: `ok(data, status)` → JSON ตรง ๆ ของ `data`
Response ผิดพลาด: `{ "error": string }` หรือ `{ "error": "Validation failed", "issues": [{field,message}] }`

| กรณี | status | body |
| --- | --- | --- |
| validation ไม่ผ่าน (ZodError) | 400 | `{error:"Validation failed", issues:[...]}` |
| body เป็น JSON ผิดรูปแบบ (SyntaxError) | 400 | `{error:"Invalid JSON body"}` |
| ไม่ได้ล็อกอิน (`ApiError 401`) | 401 | `{error:"Unauthorized"}` |
| สิทธิ์ไม่พอ (`ApiError 403`) | 403 | `{error:"Forbidden"}` / `{error:"Permission denied: <perm>"}` |
| unique ซ้ำ (P2002) | 409 | `{error:"Already exists"}` |
| FK อ้างอิงไม่มีจริง (P2003) | 400 | `{error:"Related record not found"}` |
| ไม่พบ (P2025) | 404 | `{error:"Not found"}` |
| อื่น ๆ | 500 | `{error:"Internal server error"}` |

- proxy กันทุก path **ยกเว้น** `_next/static`, `_next/image`, `favicon.ico`, `api/auth`, `api/health` → ถ้าไม่มี session ตอบ `401 {error:"UNAUTHORIZED"}` (คำขอที่มี `Authorization: Bearer` จะถูกปล่อยผ่านให้ route ตรวจ token เอง)
- การยืนยันตัวตนรองรับ 2 ทาง: **`Authorization: Bearer <token>`** (API token สำหรับ machine-to-machine) หรือ **cookie session ของ NextAuth** — token สืบทอด role/permission ของ user เจ้าของ (ไม่ทำ scope แยก)

### 6.2 ตาราง endpoint (auth = ที่ตรวจพบจริงในโค้ด หลังแก้รอบ 1)

| Method + Path | auth ที่ใช้อยู่จริง | body / query | หมายเหตุ |
| --- | --- | --- | --- |
| `POST /api/auth/[...nextauth]` | public | — | NextAuth (signin/callback/session) |
| `GET /api/auth/[...nextauth]` | public | — | NextAuth |
| `POST /api/auth/register` | public route; enabled only when `ALLOW_SELF_REGISTER=true` (otherwise 403) | `registerSchema` | ✅ บังคับ role = TECHNICIAN; disabled by default |
| `GET /api/health` | public | — | ✅ ยกเว้นใน proxy แล้ว (§12.3 ปิดแล้ว) |
| `GET /api/assets` | auth | q: `page,limit,q,type,locationId,needsReview,isActive` | คืน `{items,total,page,limit}` |
| `POST /api/assets` | **admin** | `createAssetSchema` | |
| `GET /api/assets/[id]` | auth | — | |
| `PUT /api/assets/[id]` | `asset:edit` | `updateAssetSchema` | |
| `POST /api/assets/[id]/approve` | `asset:approve` | — | ✅ แก้แล้ว (เดิม admin) |
| `POST /api/assets/[id]/reject` | `asset:approve` | — | ✅ แก้แล้ว (เดิม admin) |
| `POST /api/assets/[id]/retire` | `asset:retire` | — | ✅ แก้แล้ว (เดิม admin) |
| `POST /api/assets/[id]/page-counters` | `maintenance:complete` | `createPageCounterSchema` | บันทึกเลขหน้าเอง (Phase 2.4); ค่าต้อง ≥ ล่าสุดต่อช่อง; ถ้า `recordedAt` เป็นวันย้อนหลัง → **admin** + audit และข้าม check ≥ ล่าสุด |
| `PATCH/DELETE /api/assets/[id]/page-counters/[counterId]` | **admin** | `updatePageCounterSchema` (PATCH) | แก้/ลบรายการเดิม (เขียน audit); DELETE คืน `{deleted:true}` |
| `GET /api/assets/[id]/page-history` | auth | — | ประวัติเลขหน้าทั้งหมด เรียง `recordedAt asc` (ใช้ทำกราฟในหน้า `/assets/[id]`) |
| `GET /api/assets/stats` | auth | — | |
| `GET /api/maintenance` | auth | q: `page,limit,status,dateFrom,dateTo` | |
| `POST /api/maintenance` | **admin** | `createMaintenanceSchema` including optional requester name/contact | |
| `GET /api/maintenance/[id]` | auth | — | detail includes images |
| `PATCH /api/maintenance/[id]` | `maintenance:edit` | `updateRepairDetailsSchema` | cost may be edited only after status is `COMPLETED`; existing PUT remains supported |
| `PUT /api/maintenance/[id]` | `maintenance:edit` | `updateRepairDetailsSchema` | compatibility alias for PATCH |
| `POST /api/maintenance/[id]/claim` | `maintenance:claim` | — | เงื่อนไข: `status=OPEN` + `technicianId=null` |
| `POST /api/maintenance/[id]/complete` | `maintenance:complete` | `completeMaintenanceSchema` | ✅ แก้แล้ว (เดิม auth เท่านั้น §12.4) |
| `GET /api/maintenance/[id]/history` | auth | — | AuditLog entries ordered oldest first |
| `POST /api/maintenance/[id]/images` | `maintenance:edit` | `{imageData,caption?}` | JPG/PNG/WebP data URL, decoded file ≤ 5 MiB; content signature validated |
| `DELETE /api/maintenance/[id]/images?imageId=...` | `maintenance:edit` | query `imageId` | deletes only an image belonging to the ticket |
| `POST /api/maintenance/[id]/review` | **admin** | `reviewMaintenanceSchema` | |
| `GET/POST /api/maintenance/[id]/components` | GET: auth / POST: `maintenance:edit` | `addComponentSchema` (POST) | ✅ POST แก้แล้ว (เดิม auth เท่านั้น §12.4) |
| `GET /api/maintenance/stats` | auth | — | |
| `GET /api/locations` | auth | — | |
| `POST /api/locations` | `location:manage` | `createLocationSchema` | |
| `PUT /api/locations/[id]` | `location:manage` | `updateLocationSchema` | |
| `DELETE /api/locations/[id]` | admin | — | บล็อกถ้ามี asset ใช้งาน |
| `POST /api/locations/[id]/map-image` | `location:manage` | base64 image | ✅ แก้แล้ว (เดิม admin) |
| `DELETE /api/locations/[id]/map-image` | `location:manage` | — | ✅ แก้แล้ว (เดิม admin) |
| `GET/POST /api/customers` | GET: auth / POST: `customer:manage` | `createCustomerSchema` (POST) | คืน `{items,total,page,limit}` |
| `GET/PATCH/DELETE /api/customers/[id]` | GET: auth / PATCH/DELETE: `customer:manage` | `updateCustomerSchema` (PATCH) | DELETE บล็อกถ้ามี contract/asset/location อ้างอิง |
| `GET/POST /api/contracts` | GET: auth / POST: `customer:manage` | `createContractSchema` (POST) | คืน `{items,total,page,limit}` |
| `GET/PATCH/DELETE /api/contracts/[id]` | GET: auth / PATCH/DELETE: `customer:manage` | `updateContractSchema` (PATCH) | DELETE บล็อกถ้ามี asset อ้างอิง → 409 (rate/billingPeriod cascade) |
| `GET/POST /api/contracts/[id]/rates` | GET: auth / POST: `customer:manage` | `createContractRateSchema` (POST) | ประวัติราคาต่อแผ่น; เรียง `effectiveFrom asc`; POST ตรวจช่วงซ้อนทับ → 409 |
| `PATCH/DELETE /api/contracts/[id]/rates/[rateId]` | `customer:manage` | `updateContractRateSchema` (PATCH) | PATCH ตรวจช่วงซ้อนทับ (ยกเว้นตัวเอง) → 409; DELETE คืน `{deleted:true}` |
| `GET /api/users` | admin | — | คืน active users + permissions |
| `POST /api/users` | admin | `createUserSchema` | |
| `GET /api/users/[id]` | admin | — | |
| `PUT /api/users/[id]` | admin | `updateUserSchema` | |
| `POST /api/users/[id]/deactivate` | admin | — | บล็อกปิดใช้งานตัวเอง |
| `GET/POST /api/users/[id]/permissions` | admin | `grantPermissionSchema` (POST) | |
| `DELETE /api/users/[id]/permissions/[permission]` | admin | — | |
| `POST /api/import/bradmin` | `import:run` | XML body; q: `preview`, `recordedAt` | `?preview=1` → `{matched,unmatched,decreases,mismatches,noSerial}` (ไม่เขียน DB); commit เขียน `PageCounterLog` source `BRADMIN_IMPORT` (จับคู่ด้วย serial) |
| `POST /api/import/bradmin/csv` | `import:run` | CSV body; q: `preview`, `recordedAt` | เหมือน XML — ใช้ matching/preview/commit ร่วมกัน (`lib/bradminImport.ts`) |
| `GET /api/import/logs` | admin | — | |
| `GET /api/import/logs/[id]` | admin | — | |
| `GET /api/tokens` | admin | — | รายการ token (ไม่คืน hash/plaintext) — 2026-12-03 |
| `POST /api/tokens` | admin | `createApiTokenSchema` | ออก token ใหม่ — **คืน plaintext ครั้งเดียว** — 2026-12-03 |
| `DELETE /api/tokens/[id]` | admin | — | revoke token (ตั้ง `isActive=false`) — 2026-12-03 |
| `GET/POST /api/parts` | GET: auth (`stock:view`) / POST: `stock:manage` | `createPartSchema` (POST); q: `kind,activeOnly,q` | รายการวัสดุ/อะไหล่ (Phase 3) |
| `GET/PATCH/DELETE /api/parts/[id]` | GET: auth / PATCH/DELETE: `stock:manage` | `updatePartSchema` (PATCH) | DELETE บล็อกถ้ามีการเคลื่อนไหว/ยอดคงเหลือ → 409 |
| `GET/POST /api/stock/locations` | GET: auth (`stock:view`) / POST: `stock:manage` | `createStockLocationSchema` (POST) | POST สร้างที่เก็บของช่าง (1 คน = 1 ที่, unique `userId`) |
| `POST /api/stock/receive` | `stock:manage` | `stockReceiveSchema` | CONSUMABLE ต้องมี `unitCost` → สร้างล็อต; PART ไม่มีล็อต; ธุรกรรมเดียว + audit |
| `POST /api/stock/transfer` | `stock:manage` | `stockTransferSchema` | โอนคลังกลาง↔ช่าง; CONSUMABLE แยกตามล็อต FIFO (คงราคาทุน/วันที่รับ); `TRANSFER_OUT`+`TRANSFER_IN` ใช้ `transferGroupId` เดียวกัน; ยอดไม่พอ → 409 |
| `POST /api/stock/adjust` | `stock:manage` | `stockAdjustSchema` (ต้องมี `reason`) | `ADJUST`; ยอดห้ามติดลบ → 409; +audit |
| `GET /api/stock/balances` | auth (`stock:view`) | q: `locationId,partId,low` | ยอดคงเหลือแยกที่เก็บ (`qty` + ข้อมูล part/location) |
| `GET /api/stock/movements` | auth (`stock:view`) | q: `partId,locationId,type,from,to,page,limit` | สมุดเคลื่อนไหว (อ่านอย่างเดียว พร้อม pagination) |
| `GET /api/stock/low` | auth (`stock:view`) | — | รายการคลังกลางที่ `qty <= minQty` (เฉพาะ part ที่ตั้ง minQty) |
| `GET/POST /api/claims` | GET: auth (`stock:view`) / POST: `stock:manage` | `createClaimSchema` (POST) | เฉพาะ `Part.kind = PART` |
| `GET/PATCH /api/claims/[id]` | GET: auth / PATCH: `stock:manage` | `updateClaimSchema` (PATCH) | เปลี่ยนสถานะเป็น `RECEIVED` → รับเข้าคลังกลางเป็น `CLAIM_RECEIVE` (ไม่มีต้นทุน) |
| `POST /api/maintenance/[id]/stock-use` | `stock:manage` หรือ (`maintenance:complete` + ช่างผู้รับงาน) | `stockUseSchema` (Phase 4) | เบิกสต็อกใช้ในงานซ่อม (`JOB_USE`); งานต้องอยู่ `OPEN`/`IN_PROGRESS` |
| `POST /api/maintenance/[id]/stock-return` | `stock:manage` หรือ (`maintenance:complete` + ช่างผู้รับงาน) | `stockReturnSchema` (Phase 4) | คืนสต็อกหลังจบงาน (`JOB_RETURN`); CONSUMABLE ต้องมี `unitCost` |
| `POST /api/loaner-loans` | `loaner:manage` | `createLoanerLoanSchema` (Phase 5) | สร้างรายการยืมเครื่องยืม (สถานะ `LOANED`) |
| `GET/PATCH/DELETE /api/loaner-loans/[id]` | GET: auth / PATCH-DELETE: `loaner:manage` | `updateLoanerLoanSchema` (PATCH) | ดู/แก้ไข/ลบรายการยืมเครื่องยืม |
| `POST /api/loaner-loans/[id]/return` | `loaner:manage` | `returnLoanerLoanSchema` (Phase 5) | คืนเครื่องยืม (สถานะ `RETURNED`, บันทึก `returnedAt`) |
| `GET /api/reports/summary` | auth | — (Phase 6) | สรุปรายงานทุกโมดูล: ครัวภัณฑ์, งานซ่อม, สต็อก, เครื่องยืม + generatedAt |

> "✅ แก้แล้ว" = งานรอบ 1 ปิดประเด็นนั้นและ Planner อัปเดตตารางนี้ตามผลจริงแล้ว
> หมายเหตุ: `POST /api/assets` และ `POST /api/maintenance` ยังใช้ `requireApiAdmin` (บทบาท ADMIN) ตามเดิม
> ส่วน `PUT /api/assets/[id]` ใช้ permission `asset:edit` — admin ผ่านอัตโนมัติที่ `requireApiPermission`
> ค่าใช้จ่ายรับจากการปิดงานได้เมื่อผู้ใช้มีทั้ง `maintenance:complete` และ `maintenance:edit` (ADMIN ผ่านอัตโนมัติ); `PATCH` แก้ค่าได้หลังงานอยู่สถานะ `COMPLETED` เท่านั้น

## 7. RBAC matrix (เป้าหมายหลังแก้)

| Permission | ADMIN | TECHNICIAN | ใช้กับ |
| --- | --- | --- | --- |
| `maintenance:claim` | ✅ | ✅ | claim ticket |
| `maintenance:complete` | ✅ | ✅ | complete ticket, บันทึกเลขหน้าเอง (`POST /api/assets/[id]/page-counters`) |
| `maintenance:edit` | ✅ | ✅ | แก้ repair details |
| `asset:edit` | ✅ | ❌ | แก้ asset |
| `asset:approve` | ✅ | ❌ | approve/reject asset |
| `asset:retire` | ✅ | ❌ | retire asset |
| `location:manage` | ✅ | ❌ | จัดการ location |
| `customer:manage` | ✅ | ❌ | จัดการ customer, contract, ราคาต่อแผ่น |
| `user:manage` | ✅ | ❌ | จัดการ user |
| `import:run` | ✅ | ❌ | นำเข้า BRAdmin |
| `stock:view` | ✅ | ✅ | ดูข้อมูลสต็อก (ทุกคนที่ล็อกอิน) |
| `stock:manage` | ✅ | ❌ | รับเข้า/โอน/ปรับยอด/เคลม/จัดการ parts (มอบให้ผู้ดูแลคลังได้) |
| `loaner:manage` | ✅ | ❌ | ยืม-คืนเครื่องยืม (มอบให้ช่างได้) |

อ้างอิง: [backend/src/lib/rbac.ts](backend/src/lib/rbac.ts) — ADMIN ผ่านทุก permission โดยอัตโนมัติที่ `requireApiPermission`; `GRANTABLE_PERMISSIONS = ['asset:edit','location:manage','stock:manage','loaner:manage']`

> Phase 2: การแก้/ลบเลขหน้าเดิม (`PATCH/DELETE /api/assets/[id]/page-counters/[counterId]`) และการบันทึกด้วย `recordedAt` ย้อนหลัง = **ADMIN เท่านั้น + เขียน audit log**
> Phase 3: การเปลี่ยนสต็อก (`receive`/`transfer`/`adjust`) และการเปลี่ยนสถานะเคลม = `stock:manage` + เขียน audit log เสมอ; ทุกการเปลี่ยนสต็อกอยู่ใน `db.$transaction` เดียวกันกับ lot/balance/movement และยอดห้ามติดลบ (`updateMany ... where qty >= n` → ไม่ผ่าน = 409)

## 8. การแบ่งงานและลำดับ agent

> สถานะ: ✅ รอบ 1, รอบ 2 และ **รอบ 3 (refactor & hardening, 2026-12-04)** **ดำเนินการเสร็จแล้ว** (ดูหลักฐานใน §8.3)
> หมายเหตุ: การเปลี่ยนแปลงของรอบ 3 (helper `requireIntParam`/`parsePagination`, `lib/constants.ts`, `tests/routes.test.ts`, refactor `/api/import/bradmin*`) **ยังไม่ commit** — อยู่ใน working tree

### รอบที่ 1 — ความถูกต้อง + security (ทำพร้อมกันได้ 3 สาย)

| สาย | agent | งาน | ไฟล์ | สถานะ |
| --- | --- | --- | --- | --- |
| A | **Backend-Auth** | ปิดช่อง register ยกระดับสิทธิ์ (§12.2), แก้ proxy/health (§12.3), ทบทวน trustHost/secret | `api/auth/**`, `proxy.ts`, `lib/auth.ts`, `lib/apiAuth.ts` | ✅ เสร็จ |
| B | **Backend-Core** | ไล่ permission ทุก endpoint ตาม §6.2/§7, แก้ validation/filter, ให้ response ตรงสัญญา | `api/{assets,maintenance,locations,users,import}/**`, `lib/{schemas,rbac,...}` | ✅ เสร็จ |
| C | **Backend-Data** | ทำให้ env/migration/seed reproducible, ตรวจ `db.ts`/`prisma` | `prisma/**`, `lib/db.ts` | ✅ เสร็จ (seed idempotent) |

> A, B, C แตะคนละไฟล์ → **ทำพร้อมกันได้**
> ⚠️ จุดชนกันที่ต้องระวัง: ถ้า B ต้องแก้ `lib/apiAuth.ts` (ของ A) → หยุดและแจ้ง Planner

### รอบที่ 2 — test + ปิดงาน

| สาย | agent | งาน | ต้องรอ | สถานะ |
| --- | --- | --- | --- | --- |
| D | **QA Reviewer** | ตั้ง Vitest + เขียน test ครอบ endpoint หลัก (auth 401/403, validation 400, happy path 200/201, state machine ของ ticket) | **รอ A, B เสร็จ** เพราะสัญญาต้องนิ่งก่อน | ✅ backend 123 tests ผ่าน ณ 2026-12-19; frontend 232 tests ผ่าน |
| E | **Planner** | อัปเดต SPEC/DECISIONS ตามผลจริง | รอ D | ✅ เสร็จ (ไฟล์นี้) |

### 8.3 หลักฐานการตรวจ (verified evidence)

| ตรวจ | คำสั่ง | ผลลัพธ์ |
| --- | --- | --- |
| Type-check / lint | backend + frontend workspace checks | ✅ ผ่านทั้งสอง workspace (2026-12-19, หลัง Phase 3) |
| Build | backend + frontend `npm run build` | ✅ backend 41 API routes; frontend 16 app routes (2026-12-19) |
| Unit/route tests | backend + frontend | ✅ backend 123/123 (11 ไฟล์); frontend 232/232 (36 ไฟล์) — 2026-12-19 |
| Prisma validate | `cd backend && npm exec prisma validate` | ✅ schema valid หลัง Phase 3 (2026-12-19) |
| DB + migration | `prisma migrate status` | ✅ MySQL `:3002` — apply ครบ 9 migration (schema up to date, 2026-12-19) |
| Seed | `npm run seed` / `seed:demo` | ✅ `seed:base`+`seed:demo` ผ่านกับ MySQL จริง (2026-12-19); ยืนยันตาราง `part`/`stocklocation`/`stockbalance`/`stocklot`/`stockmovement`/`claimrecord` + permission `stock:view` ของช่าง |
| E2E API (production `next start`) | login + ยิง endpoint | ✅ ผลเดิม 16/16 API-token checks (2026-12-03); routes Phase 0–2 ยังไม่ได้ทดสอบ e2e กับ MySQL |

> รัน E2E จริงกับ MySQL ในเครื่อง (2026-12-02, อัปเดต 2026-12-03): login สำเร็จ (ได้ session + permissions), proxy กันถูก, RBAC ถูกต้อง, API token ทำงาน

## 9. เกณฑ์งานเสร็จ (Definition of Done — API)

สถานะ ณ ปิดรอบ 1+2 (2026-12-02; อัปเดตตัวเลข 2026-12-03):

- [x] `npm run type-check` ผ่าน
- [x] `npm run build` ผ่าน
- [x] tests ผ่านทั้งหมด (backend 123/123; frontend 232/232 ณ 2026-12-19)
- [x] ทุก endpoint ตอบ status/body ตรง §6.1–6.2
- [x] permission ตรง §7 (ไม่มี endpoint เปลี่ยนข้อมูลที่เหลือแค่ "auth เท่านั้น")
- [x] ไม่มี secret/token ในโค้ดหรือไฟล์ track — ✅ ตรวจแล้ว (2026-12-04): track เฉพาะ `backend/.env.example` (ค่า placeholder); ไม่มี `.env` หรือ secret จริงในไฟล์ที่ track
- [x] report ระบุชัดว่าอะไรทดสอบแล้ว/ยังไม่ได้ทดสอบ (ห้ามอ้างว่าทดสอบถ้าไม่ได้ทำ)

> ข้อที่ยังไม่ติ๊ก = งานรอบถัดไป ไม่ใช่ blocker ของรอบนี้

## 10. สมมติฐาน (Assumptions)

1. Client ภายนอกยืนยันตัวตนได้ 2 ทาง: **cookie session ของ NextAuth** หรือ **API token (`Authorization: Bearer`)** — เปิดใช้ API token แล้วเมื่อ 2026-12-03 (ดู DECISIONS.md)
2. ยังไม่ตัดสินใจเป้าหมาย deploy — โฟกัส local
3. การเพิ่ม API token ไม่กระทบ flow เดิม — client ที่ใช้ cookie session ยังทำงานเหมือนเดิม (Bearer เป็นทางเลือกเสริม)

## 11. คำถามที่ยังเปิดอยู่ (Open questions)

1. ~~ต้องการ **API token / API key** สำหรับ client ที่ไม่ใช่เบราว์เซอร์ (mobile) หรือใช้ cookie session ต่อ?~~ — ✅ **ทำแล้ว (2026-12-03)**: เพิ่มโมเดล `ApiToken` + `GET/POST /api/tokens`, `DELETE /api/tokens/[id]` (admin); `requireApiAuth` รับ `Authorization: Bearer` โดยสืบทอด role/permission ของ user เจ้าของ — ใช้คู่กับ cookie session เดิมได้
2. `register` เปิดได้เฉพาะเมื่อ `ALLOW_SELF_REGISTER=true`; ค่าเริ่มต้นปิด และผู้สมัครที่เปิดใช้งานจะเป็น TECHNICIAN เท่านั้น
3. test runner = **Vitest** — ✅ ยืนยันและติดตั้งแล้ว
4. ลบ `backend/src/features/**` (dead code)? — ✅ **ลบแล้ว** (2026-12-02)
5. ลบ dependency ของ UI ที่ไม่ใช้แล้ว? — ✅ **ลบแล้ว** (radix-ui, lucide-react, tailwindcss, tailwind-merge, autoprefixer, postcss, clsx, swr, class-variance-authority) + ลบ `postcss.config.js`, `tailwind.config.ts`, `lib/utils.ts` ที่ไม่ใช้แล้ว
6. แก้ `npm run lint` ของ Next 16 (`next lint` ใช้ไม่ได้)? — ✅ **ปิดแล้ว** (2026-12-02) ย้ายเป็น ESLint 9 + flat config (`backend/eslint.config.mjs`), script = `eslint .` — 48 ไฟล์ 0 error

## 12. ของค้าง / ความเสี่ยงที่รู้ (Known issues)

> สถานะ ณ 2026-12-02: §12.2, §12.3, §12.4, §12.5 **ปิดแล้วในรอบ 1** — เก็บไว้เป็นบันทึกพร้อมหมายเหตุการแก้

### 12.1 ~~Dead code — `backend/src/features/**`~~ ✅ ปิดแล้ว
เดิม: หลังลบ UI โค้ด server actions/queries เดิมไม่มีที่ไหน import
แก้: **ลบทั้งโฟลเดอร์ `backend/src/features/**` (15 ไฟล์)** และ `backend/src/lib/utils.ts` (ไม่มีที่ไหน import; เป็นที่เดียวที่ใช้ clsx/tailwind-merge) เมื่อ 2026-12-02 — type-check/build/test ยังผ่าน

### 12.2 ~~ความปลอดภัยระดับสูง — `POST /api/auth/register` เปิดสาธารณะ + รับ role ADMIN~~ ✅ ปิดแล้ว
เดิม: `registerSchema` ยอมรับ `role: 'ADMIN' | 'TECHNICIAN'` และ endpoint ไม่มี auth → ใครก็สมัครเป็น ADMIN ได้
แก้: ตัดฟิลด์ `role` ออกจาก `registerSchema` และ route บังคับ `role: 'TECHNICIAN'` เสมอ (`backend/src/lib/schemas.ts`, `backend/src/app/api/auth/register/route.ts`)

### 12.3 ~~`/api/health` ใช้งานไม่ได้จริง~~ ✅ ปิดแล้ว
เดิม: handler ไม่มี auth แต่ proxy กันทุก path ที่ไม่ใช่ `api/auth` → probe ได้ 401
แก้: เพิ่ม `api/health` ใน matcher exception ของ `backend/src/proxy.ts`

### 12.4 ~~endpoint เปลี่ยนข้อมูลที่ใช้แค่ `requireApiAuth`~~ ✅ ปิดแล้ว
เดิม: `maintenance/[id]/complete`, `maintenance/[id]/components` (POST) ผู้ใช้ที่ล็อกอินคนใดก็เรียกได้
แก้: ผูก permission แล้ว — `maintenance:complete` และ `maintenance:edit` ตามลำดับ

### 12.5 ~~ความสอดคล้องของ permission~~ ✅ ปิดแล้ว
เดิม: approve/reject/retire asset, map-image, bradmin import ใช้ `requireApiAdmin`
แก้: เปลี่ยนเป็น `asset:approve`, `asset:retire`, `location:manage`, `import:run` ตาม §7 แล้ว

### 12.6 เอกสาร/ของค้างอื่น
- `HANDOFF.md` — ✅ อัปเดตให้ตรงกับสถานะจริงแล้ว (2026-12-07)
- `backend/src/lib/utils.ts` — ✅ ลบแล้ว (ไม่มีใครใช้; ดู §12.1)
- `npm run lint` — ✅ แก้แล้ว (§11 ข้อ 6): ESLint 9 + flat config (`backend/eslint.config.mjs`), แทน `next lint` ที่ถูกตัดใน Next 16

## 13. ปรับกรอบโปรเจกต์ + เปลี่ยนชื่อโฟลเดอร์ (2026-12-03)

- **กรอบที่ถูกต้อง**: Tec Manage มี **เป้าหมายเป็นเว็บแอป full-stack web** — ปัจจุบันอยู่ **เฟสพัฒนา backend**; frontend/UI จะทำ **ใน repo นี้** (โฟลเดอร์ `frontend/`) ใน **เฟสถัดไป** จึง**ไม่ใช่โปรเจกต์ API-only** และไม่มีข้อห้ามสร้าง UI
- **เปลี่ยนชื่อโฟลเดอร์**: `frontend/` → **`backend/`** (ของเดิมในโฟลเดอร์นี้เป็น backend/API ทั้งหมด ชื่อเดิมทำให้เข้าใจผิด)
  - workspace root: `package.json` → `workspaces: ["backend", "frontend"]`
  - `.gitignore`, CI (`working-directory: backend`), `backend/start-dev.ps1`, `backend/package.json` (`name: techmanage-backend`) อัปเดตแล้ว
  - งานเฟสถัดไป (frontend) ให้สร้างโฟลเดอร์ `frontend/` ใหม่ที่ root แล้วเพิ่มใน `workspaces`
- ตรวจหลังเปลี่ยน (2026-12-03): type-check ✅ · test 56/56 ✅ · build ✅ (30 routes); ปัจจุบันมี backend 123 tests, frontend 232 tests และ backend build 41 API routes (ตรวจ 2026-12-19 หลัง Phase 3)
