# HANDOFF.md

> สถานะจริงของ repo ณ **2026-12-19** (Phase 3 complete)
> เอกสารที่เกี่ยวข้อง: [SPEC.md](SPEC.md), [TASKS_v4.md](TASKS_v4.md), [backend/DECISIONS.md](backend/DECISIONS.md)

---

## 0. สถานะตรวจจริงล่าสุด

| ตรวจ | ผลลัพธ์ |
| --- | --- |
| Backend type-check / lint / test | ✅ 123 tests / 11 ไฟล์ (Phase 3 — 2026-12-19) |
| Frontend type-check / lint / test | ✅ 232 tests / 36 ไฟล์ (Phase 3 — 2026-12-19) |
| Backend build | ✅ 41 API routes |
| Frontend build | ✅ 16 app routes |
| Prisma validate | ✅ (schema.prisma) |
| Migrate / seed กับ DB จริง | ✅ MySQL `:3002` — `prisma migrate deploy` ครบ 9 migration; `seed:base`+`seed:demo` ผ่าน (2026-12-19); ยืนยัน `Part`/`StockLocation`/`StockBalance`/`StockLot`/`StockMovement`/`ClaimRecord` มีจริง + ช่างมี `stock:view` |

---

## 1. ภาพรวมระบบ

**Tec Manage** — เว็บแอป full-stack (Next.js) สำหรับศูนย์บริการเครื่องพิมพ์ภายนอก (ลูกค้า: อบจ., โรงเรียน ฯลฯ)
- บริษัทดูแลเครื่องพิมพ์/คอมพิวเตอร์ให้ลูกค้าตามสัญญา
- ผู้ใช้ระบบ: พนักงานของบริษัทเท่านั้น (Service/ADMIN, ช่าง/TECHNICIAN, ผู้ดูแลคลัง)
- ลูกค้าไม่ล็อกอิน (เปิดดูผ่าน QR ได้ในอนาคต — Phase 7)

workspaces: `backend/` (REST API, Prisma/MySQL, port **3001**) | `frontend/` (Next.js UI, port **3000**)

---

## 2. Stack

| ส่วน | ค่า |
| --- | --- |
| Runtime | Next.js 16.4.6 (App Router, Turbopack), Node 18+ |
| Auth | NextAuth v5 beta.19 (Credentials + JWT, `maxAge: 8h`) |
| ORM / DB | Prisma 5.x — **MySQL** port **3002**, db `tec_management` |
| Validation | Zod 4.6.7 |
| Test | Vitest 5.x (backend), Vitest + RTL (frontend) |
| Backend port | **3001** |
| Frontend port | **3000** |

---

## 3. โครงสร้างโปรเจกต์

```text
.
├── package.json              <- workspace root (["backend","frontend"])
├── SPEC.md                   <- ข้อกำหนดระบบ
├── TASKS_v4.md               <- แผนงาน Phase 0–9
├── HANDOFF.md                <- เอกสารนี้
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── seed.js           <- seed:base + seed:demo (แยกกัน)
│   │   └── migrations/
│   │       ├── 20261113000000_init/
│   │       ├── 20261203000000_add_api_token/
│   │       ├── 20261217000000_maintenance_details_images/
│   │       ├── 20261217120000_customer_contracts/
│   │       ├── 20261219000000_phase0_schema_fixes/
│   │       ├── 20261219010000_drop_maintenance_brand/
│   │       ├── 20261219020000_phase1_contract_rates/
│   │       ├── 20261219030000_phase2_page_counters/
│   │       └── 20261219040000_phase3_stock_core/
│   └── src/
│       ├── app/api/**        <- 41 route handlers
│       ├── lib/              <- auth, apiAuth, apiResponse, schemas, rbac, db, constants, stock, ...
│       └── proxy.ts          <- auth gate (401 JSON)
└── frontend/
    ├── src/app/**            <- 16 app routes
    ├── src/lib/              <- nav, permissions, hooks, types
    └── tests/ + e2e/
```

---

## 4. API Endpoints

| Method + Path | สิทธิ์ |
| --- | --- |
| `POST/GET /api/auth/[...nextauth]` | public |
| `POST /api/auth/register` | public (ต้อง `ALLOW_SELF_REGISTER=true`) |
| `GET /api/health` | public |
| `GET /api/assets` | auth |
| `POST /api/assets` | admin |
| `GET/PUT /api/assets/[id]` | GET: auth / PUT: `asset:edit` |
| `POST /api/assets/[id]/approve` | `asset:approve` (ต้อง `needsReview=true`) |
| `POST /api/assets/[id]/reject` | `asset:approve` (ต้อง `needsReview=true`) |
| `POST /api/assets/[id]/retire` | `asset:retire` |
| `POST/GET /api/assets/[id]/page-counters` | POST: `maintenance:complete` / GET: auth |
| `PATCH/DELETE /api/assets/[id]/page-counters/[counterId]` | admin |
| `GET /api/assets/[id]/page-history` | auth |
| `GET /api/assets/stats` | auth |
| `GET /api/maintenance` | auth |
| `POST /api/maintenance` | admin |
| `GET/PATCH/PUT /api/maintenance/[id]` | GET: auth / PATCH/PUT: `maintenance:edit` |
| `POST /api/maintenance/[id]/claim` | `maintenance:claim` |
| `POST /api/maintenance/[id]/complete` | `maintenance:complete` |
| `POST /api/maintenance/[id]/review` | admin |
| `GET/POST /api/maintenance/[id]/components` | GET: auth / POST: `maintenance:edit` |
| `GET /api/maintenance/[id]/history` | auth |
| `POST/DELETE /api/maintenance/[id]/images` | `maintenance:edit` |
| `GET /api/maintenance/stats` | auth |
| `GET /api/locations` | auth |
| `POST /api/locations` | `location:manage` |
| `PUT/DELETE /api/locations/[id]` | `location:manage` / admin |
| `POST/DELETE /api/locations/[id]/map-image` | `location:manage` |
| `GET/POST /api/customers` | GET: auth / POST: `customer:manage` |
| `GET/PATCH/DELETE /api/customers/[id]` | GET: auth / PATCH/DELETE: `customer:manage` |
| `GET/POST /api/contracts` | GET: auth / POST: `customer:manage` |
| `GET/PATCH/DELETE /api/contracts/[id]` | GET: auth / PATCH/DELETE: `customer:manage` |
| `GET/POST /api/contracts/[id]/rates` | GET: auth / POST: `customer:manage` |
| `PATCH/DELETE /api/contracts/[id]/rates/[rateId]` | `customer:manage` |
| `GET/POST /api/users` | admin |
| `GET/PUT /api/users/[id]` | admin |
| `POST /api/users/[id]/deactivate` | admin (revoke API tokens ด้วย) |
| `GET/POST /api/users/[id]/permissions` | admin (POST = upsert, idempotent) |
| `DELETE /api/users/[id]/permissions/[permission]` | admin |
| `POST /api/import/bradmin` | `import:run` |
| `POST /api/import/bradmin/csv` | `import:run` |
| `GET /api/import/logs`, `GET /api/import/logs/[id]` | admin |
| `GET/POST /api/tokens` | admin |
| `DELETE /api/tokens/[id]` | admin |
| `GET/POST /api/parts` | GET: `stock:view` / POST: `stock:manage` |
| `GET/PATCH/DELETE /api/parts/[id]` | GET: auth / PATCH/DELETE: `stock:manage` |
| `GET/POST /api/stock/locations` | GET: `stock:view` / POST: `stock:manage` |
| `POST /api/stock/receive` | `stock:manage` |
| `POST /api/stock/transfer` | `stock:manage` |
| `POST /api/stock/adjust` | `stock:manage` (ต้องมี `reason`) |
| `GET /api/stock/balances` | `stock:view` |
| `GET /api/stock/movements` | `stock:view` |
| `GET /api/stock/low` | `stock:view` |
| `GET/POST /api/claims` | GET: `stock:view` / POST: `stock:manage` |
| `GET/PATCH /api/claims/[id]` | GET: auth / PATCH: `stock:manage` |
| `POST /api/maintenance/[id]/stock-use` | `stock:manage` หรือ (`maintenance:complete` + ช่างผู้รับงาน) | เบิกสต็อกใช้ในงานซ่อม (`JOB_USE`); งานต้องอยู่ `OPEN`/`IN_PROGRESS` |
| `POST /api/maintenance/[id]/stock-return` | `stock:manage` หรือ (`maintenance:complete` + ช่างผู้รับงาน) | คืนสต็อกหลังจบงาน (`JOB_RETURN`); CONSUMABLE ต้องมี `unitCost` |
| `GET/POST /api/loaner-loans` | GET: auth / POST: `loaner:manage` | รายการยืมเครื่องยืม + สร้างรายการยืมใหม่ |
| `GET/PATCH/DELETE /api/loaner-loans/[id]` | GET: auth / PATCH-DELETE: `loaner:manage` | ดู/แก้ไข/ลบรายการยืมเครื่องยืม |
| `POST /api/loaner-loans/[id]/return` | `loaner:manage` | คืนเครื่องยืม (สถานะเป็น RETURNED, บันทึก returnedAt) |
| `GET /api/reports/summary` | auth | สรุปรายงานทุกโมดูล: ครัวภัณฑ์, งานซ่อม, สต็อก, เครื่องยืม + generatedAt |

---

## 5. Database

Provider: **MySQL** | models:
`User`, `UserPermission`, `ApiToken`, `Location`, `Customer`, `Contract`,
`ContractRate` + `BillingPeriod` (Phase 1),
`Asset` (+ `brand` Phase 0.3), `AssetImage`,
`PageCounterLog` (+ `totalBw`/`totalColor`/`maintenanceId` Phase 2),
`Part` + `StockLocation` + `StockBalance` + `StockLot` + `StockMovement` + `ClaimRecord` (Phase 3),
`MaintenanceLog`, `MaintenanceImage`, `ComponentLog`, `ImportLog`, `AuditLog`

Migrations ที่ apply แล้ว (MySQL จริง, ครบ 9 — 2026-12-19):
1. `20261113000000_init`
2. `20261203000000_add_api_token`
3. `20261217000000_maintenance_details_images`
4. `20261217120000_customer_contracts`
5. `20261219000000_phase0_schema_fixes`
6. `20261219010000_drop_maintenance_brand`
7. `20261219020000_phase1_contract_rates`
8. `20261219030000_phase2_page_counters`
9. `20261219040000_phase3_stock_core`

SQL ของ migration ล่าสุด (อ้างอิง — apply แล้ว):
```sql
-- 20261219000000_phase0_schema_fixes
ALTER TABLE AssetImage MODIFY url LONGTEXT;
ALTER TABLE ImportLog MODIFY parsed LONGTEXT;
ALTER TABLE Location MODIFY mapImageUrl TEXT;
ALTER TABLE Asset ADD COLUMN brand VARCHAR(200) NULL;
UPDATE Asset SET brand = (ค่าล่าสุดจาก MaintenanceLog.brand);

-- 20261219010000_drop_maintenance_brand
ALTER TABLE `MaintenanceLog` DROP COLUMN `brand`;

-- 20261219020000_phase1_contract_rates
ALTER TABLE `Contract` ADD COLUMN `contractedQty` INTEGER NULL;
CREATE TABLE `ContractRate` ( -- contractId, pricePerPageBw/Color DECIMAL(12,4), effectiveFrom, effectiveTo?
  INDEX `ContractRate_contractId_effectiveFrom_idx`(`contractId`, `effectiveFrom`),
  FK contractId → Contract.id ON DELETE CASCADE);
CREATE TABLE `BillingPeriod` ( -- contractId, label, startDate, endDate
  INDEX `BillingPeriod_contractId_startDate_idx`(`contractId`, `startDate`),
  FK contractId → Contract.id ON DELETE CASCADE);

-- 20261219030000_phase2_page_counters
ALTER TABLE `PageCounterLog`
  ADD COLUMN `totalBw` INTEGER NULL,
  ADD COLUMN `totalColor` INTEGER NULL,
  ADD COLUMN `maintenanceId` INTEGER NULL;
UPDATE `PageCounterLog` SET `totalBw` = `total`, `totalColor` = 0 WHERE `totalBw` IS NULL;
ALTER TABLE `PageCounterLog`
  ADD CONSTRAINT `PageCounterLog_maintenanceId_fkey`
  FOREIGN KEY (`maintenanceId`) REFERENCES `MaintenanceLog`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

-- 20261219040000_phase3_stock_core
CREATE TABLE `Part` ( -- code UNIQUE, name, kind, unit, minQty?, isActive
  INDEX `Part_kind_isActive_idx`(`kind`, `isActive`));
CREATE TABLE `StockLocation` ( -- name, type, userId? UNIQUE, isActive
  INDEX `StockLocation_type_isActive_idx`(`type`, `isActive`),
  FK userId → User.id ON DELETE SET NULL);
CREATE TABLE `StockBalance` ( -- partId, locationId, qty
  UNIQUE(`partId`, `locationId`), INDEX(`locationId`),
  FK partId → Part.id RESTRICT, FK locationId → StockLocation.id RESTRICT);
CREATE TABLE `StockLot` ( -- partId, locationId, receivedAt, qtyRemaining, unitCost DECIMAL(12,2), sourceLotId?
  INDEX(`partId`,`locationId`,`receivedAt`), INDEX(`sourceLotId`),
  FK partId/locationId RESTRICT, FK sourceLotId → StockLot.id SET NULL);   -- FIFO
CREATE TABLE `StockMovement` ( -- type, partId, locationId, qty, balanceAfter, unitCost?, lotId?, maintenanceId?, transferGroupId?, reason?, createdBy
  INDEX(`partId`,`createdAt`), INDEX(`locationId`,`createdAt`), INDEX(`transferGroupId`),
  FK partId/locationId RESTRICT, FK lotId SET NULL, FK maintenanceId → MaintenanceLog.id SET NULL, FK createdBy → User.id RESTRICT);
  -- สมุดเคลื่อนไหว: เขียนอย่างเดียว ห้ามแก้/ลบ
CREATE TABLE `ClaimRecord` ( -- claimNo, supplierName, partId, qty, sentAt, receivedAt?, status, note?, createdBy
  INDEX(`status`), INDEX(`partId`),
  FK partId/createdBy RESTRICT);   -- เฉพาะ Part.kind = PART
```

---

## 6. RBAC

| Permission | ADMIN | TECHNICIAN | หมายเหตุ |
| --- | :---: | :---: | --- |
| `maintenance:claim` | ✅ | ✅ | |
| `maintenance:complete` | ✅ | ✅ | |
| `maintenance:edit` | ✅ | ✅ | |
| `stock:view` | ✅ | ✅ | สิทธิ์พื้นฐานของช่าง (ดูข้อมูลสต็อก) |
| `asset:edit` | ✅ | ❌ | มอบได้ |
| `asset:approve` | ✅ | ❌ | |
| `asset:retire` | ✅ | ❌ | |
| `location:manage` | ✅ | ❌ | มอบได้ |
| `user:manage` | ✅ | ❌ | |
| `customer:manage` | ✅ | ❌ | |
| `import:run` | ✅ | ❌ | |
| `stock:manage` | ✅ | ❌ | มอบได้ (รับเข้า/โอน/ปรับยอด/เคลม/จัดการ parts) |

ADMIN bypass permission check อัตโนมัติ | `GRANTABLE_PERMISSIONS = ['asset:edit','location:manage','stock:manage']`
`DEFAULT_TECHNICIAN_PERMISSIONS` = `maintenance:claim`, `maintenance:complete`, `maintenance:edit`, `stock:view` (เพิกถอนไม่ได้)

---

## 7. วิธีรัน

```powershell
# ตั้ง env
Copy-Item backend/.env.example backend/.env
# แก้ DATABASE_URL, AUTH_SECRET, NEXTAUTH_SECRET ใน backend/.env

# ติดตั้ง
npm install

# Apply migration + seed
cd backend
npx prisma migrate deploy
npm run seed          # สร้าง admin จาก env SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD
# หรือ
npm run seed:demo     # รวม demo customers/contracts/assets/tickets

# รันเซิร์ฟเวอร์
npm run dev           # backend: http://localhost:3001

# terminal ที่ 2
cd ../frontend
npm run dev           # frontend: http://localhost:3000
```

---

## 8. Seed

| Script | สิ่งที่สร้าง |
| --- | --- |
| `npm run seed` | Admin user จาก `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD` (default: admin@demo.com/demo1234) |
| `npm run seed:demo` | ทุกอย่างข้างต้น + 2 ช่าง, 2 ลูกค้า, 2 สัญญา, 3 สถานที่, 6 เครื่อง, page counters, 5 ใบงาน |

ทั้งคู่ **idempotent** (upsert / count guard) | ไม่พิมพ์รหัสผ่านออก stdout | บล็อก `seed:demo` บน production ถ้าไม่ตั้ง `ALLOW_DEMO_SEED=true`

---

## 9. ปัญหาค้างอยู่

| # | รายการ | ระดับ |
| --- | --- | --- |
| A | ~~Apply migration กับ MySQL จริง~~ — ✅ apply ครบ 9 ตัวกับ MySQL `:3002` แล้ว + seed ผ่าน (2026-12-19) | ✅ เสร็จ |
| B | `BillingPeriod` มีแต่ model + migration ยังไม่มี API/UI (Phase 1.2 ตั้งใจทำเฉพาะ model; กฎรอบตัด O1 ค้าง) | 🟡 รอ O1 |
| C | Integration test ต่อ DB จริง (ยังมีแต่ unit/mock) | 🟡 Phase 9 |
| D | `mapImageUrl` ยังเก็บ path ไฟล์ local (Phase 0.6 ย้ายไป object storage) | 🟢 Low |
| E | Secret scan ใน Git history ยังไม่ได้ทำ | 🟢 Low |

---

## 10. Phase ที่เสร็จแล้ว

| Phase | สรุป | วันที่ |
| --- | --- | --- |
| Backend foundation | RBAC, auth, API, Prisma/MySQL, 76 tests | 2026-12-04 |
| Backend hardening | P1-P11: deactivate revoke tokens, upsert permission, state guard, import tx, enum/date validation, N+1 fix, constants | 2026-12-17 |
| Frontend M0–M5 | 13 routes, 168 tests, e2e stubs | 2026-12-17 |
| **Phase 0** | register guard, column type migration, Asset.brand (ลบ `MaintenanceLog.brand`), seed:base+demo, docs | **2026-12-19** |
| **Phase 1** | `ContractRate` + `BillingPeriod` (model), `Contract.contractedQty`, API `/api/contracts/[id]/rates` (CRUD, `customer:manage`), UI ประวัติราคาในหน้าสัญญา, ตรวจ location↔customer ใน asset API | **2026-12-19** |
| **Phase 2** | `PageCounterLog` + `totalBw`/`totalColor`/`maintenanceId`; BRAdmin import จับคู่ serial + preview + `recordedAt` + source `BRADMIN_IMPORT`; API บันทึก/แก้/ลบเลขหน้าเอง (`GET/POST/PATCH/DELETE`) + `GET /page-history`; UI ฟอร์มกรอกเลขหน้า + กราฟประวัติ ในหน้า assets/[id] | **2026-12-19** |
| **Phase 3** | สต็อกแกน: `Part`/`StockLocation`/`StockBalance`/`StockLot`(FIFO)/`StockMovement`/`ClaimRecord`; API `/api/parts`, `/api/stock/*` (รับเข้า/โอน/ปรับยอด/ยอดคงเหลือ/สมุดเคลื่อนไหว/ของใกล้หมด), `/api/claims`; FIFO ต้นทุน + ยอดห้ามติดลบ + ธุรกรรมเดียว; UI `/parts`, `/stock` (ฟอร์มรับเข้า/โอน/ปรับยอด), `/claims`, แบนเนอร์ของใกล้หมดบน dashboard; `stock:view` เป็นสิทธิ์พื้นฐานของช่าง | **2026-12-19** |
| **Phase 4** | ผูกใบงานกับสต็อก: `JOB_USE`/`JOB_RETURN` movement type; API `POST /api/maintenance/[id]/stock-use` (เบิกสต็อกใช้ในงานซ่อม, ตรวจสถานะงาน + สิทธิ์ `stock:manage` หรือ `maintenance:complete` กรณีช่างผู้รับ), `POST /api/maintenance/[id]/stock-return` (คืนสต็อกหลังจบงาน); UI ปุ่มเบิก/คืนวัสดุบนหน้า `/maintenance/[id]` + panel แสดงสมุดเคลื่อนไหวสต็อกของงานนั้น | **2026-12-22** |
| **Phase 5** | เครื่องยืม (LoanerLoan): model `LoanerLoan` + migration; API `GET/POST /api/loaner-loans`, `GET/PATCH/DELETE /api/loaner-loans/[id]`, `POST /api/loaner-loans/[id]/return` (สิทธิ์ `loaner:manage`); UI หน้า `/loaner-loans` (ตารางรายการยืม + ฟอร์มยืม/คืน) badge สถานะ ยืมอยู่/คืนแล้ว/เกินกำหนด | **2026-12-22** |
| **Phase 6** | รายงาน + ส่งออก CSV/XLSX: API `GET /api/reports/summary` (สรุปครุภัณฑ์, งานซ่อม, สต็อก, เครื่องยืม); UI หน้า `/reports` แสดงการ์ดสรุป 4 หมวด + ภาพรวมการดำเนินงาน + ปุ่มส่งออก CSV (Blobs) และพิมพ์ | **2026-12-22** |

---

## 11. Phase ถัดไป (ตาม TASKS_v4.md)

```
Phase 2 — PageCounterLog (BW/Color), BRAdmin parser อัปเดต, UI กรอกเลขหน้า          [เสร็จ 2026-12-19]
Phase 3 — สต็อก (Part, StockLocation, StockLot, StockMovement, ClaimRecord)      [เสร็จ 2026-12-19]
Phase 4 — ผูกใบงานกับสต็อก + เติมของช่าง                                          [เสร็จ 2026-12-22]
Phase 5 — เครื่องยืม (LoanerLoan)                                                  [เสร็จ 2026-12-22]
Phase 6 — รายงาน + ส่งออก CSV/XLSX                                                  [เสร็จ 2026-12-22]
Phase 7 — QR ต่อเครื่อง (public + technician view)                                  <- ถัดไป
Phase 8 — สิทธิ์และการแสดงผลจริง                                                  [เสร็จ 2026-12-22]
Phase 9 — Integration test, e2e, Docker Compose
```

dependency: Phase 0 → Phase 1 → Phase 2 → Phase 6 | Phase 0 → Phase 3 → Phase 4 → Phase 5 → Phase 6
