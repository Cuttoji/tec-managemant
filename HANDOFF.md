# HANDOFF.md

> เอกสารนี้เขียนจาก **สถานะจริงของ repo ปัจจุบัน** เท่านั้น อ้างอิงจากไฟล์ใน repo และผลลัพธ์คำสั่งที่รันจริงในเครื่อง (2026-12-07) จุดที่ยังไม่ได้ตรวจจะระบุว่า "ยังไม่ได้ตรวจ" ไม่เดา
> เอกสารที่เกี่ยวข้อง: [SPEC.md](SPEC.md), [backend/DECISIONS.md](backend/DECISIONS.md), [backend/AGENTS.md](backend/AGENTS.md)

## 0. สถานะตรวจจริงล่าสุด (verified state)

| ตรวจ | คำสั่ง | ผลลัพธ์ |
| --- | --- | --- |
| Type-check | `cd backend && npm run type-check` | ✅ exit 0 |
| Build | `cd backend && npm run build` | ✅ Next.js 16.4.6 compiled successfully (30 API routes, ไม่มีหน้าเว็บ) |
| API tests | `cd backend && npm test` | ✅ 56/56 ผ่าน (Vitest, 7 ไฟล์) |
| Prisma validate | `cd backend && npx prisma validate` | ✅ exit 0 |
| Migrate | `prisma migrate status` | ✅ schema up to date (baseline migration แล้ว) |
| Seed | `npm run seed` | ✅ ผ่าน + idempotent |
| E2E (MySQL จริง) | `npm run start` + ยิง API | ✅ health=200, no-session=401, admin `/api/users`=200, tech `/api/users`=403, tech approve=403 **+ API token 16/16 ผ่าน** (2026-12-03: ออก token, Bearer=200, tech token `/api/users`=403, revoke→401, list ไม่มี secret) |
| Lint | `cd backend && npm run lint` | ✅ ESLint 9 + flat config (`backend/eslint.config.mjs`) — 0 error |
| Git | `git status` | ⚠️ commit ล่าสุด = `eec96e5` (2026-12-04); **มีไฟล์แก้ค้างยังไม่ commit** 15 ไฟล์ + `backend/src/lib/constants.ts` ใหม่ (ดู §13) |

---

## 1. ภาพรวมระบบ

### 1.1 ระบบนี้คืออะไร
โปรเจกต์ **Tec Manage** เป็น **เว็บแอป full-stack (Next.js)** สำหรับจัดการทรัพย์สิน/ครุภัณฑ์และงานซ่อมของศูนย์บริการ — เป้าหมายปลายทางคือเว็บแอปให้พนักงาน (admin/ช่าง) ใช้ผ่าน UI และเปิด API ให้ระบบภายนอก (mobile / Postman / ระบบอื่น) เชื่อมได้
**ปัจจุบันอยู่เฟสพัฒนา backend** (Next.js Route Handlers) — **Frontend/UI ยังไม่เริ่ม** จะทำในเฟสถัดไป (โฟลเดอร์ `frontend/` แยกใน repo นี้); รอบนี้โฟกัส backend/API จึงยังไม่มีหน้าจอ

ความสามารถหลัก (ฝั่ง API):
- จัดการ Asset (PRINTER / COMPUTER / SCANNER / OTHER) + approve/reject/retire + review flags
- Maintenance ticket / work order: claim → complete → review (state machine)
- Component log (Toner/Drum ฯลฯ) ต่อ ticket
- Location + map image (base64 data URL)
- User + per-user permission (RBAC)
- นำเข้าเครื่องจาก BRAdmin CSV/XML (upsert by serial)
- Page counter log, Import log, Audit log

### 1.2 Stack และเวอร์ชันที่ใช้จริง
จากไฟล์ package.json จริง:
- Root workspace: [package.json](package.json) (`workspaces: ["backend"]`)
- App: [backend/package.json](backend/package.json)

| ส่วน | ค่า |
| --- | --- |
| Runtime | Next.js `^16.3.5` (ติดตั้งจริง **16.4.6**) (App Router, Turbopack), Node 18+ (CI ใช้ Node 20) |
| React | `^19.0.0` (ติดตั้งจริง **19.3.1**) — อัปจาก 18 เมื่อ 2026-12-03 เพื่อลบ deprecation warning ของ Next 16 |
| API layer | Next.js Route Handlers ใต้ `backend/src/app/api/**` |
| Auth | NextAuth v5 `^5.0.0-beta.19` (Credentials, session = JWT, `trustHost: true`) |
| ORM / DB | Prisma `^5.13.0` / `@prisma/client ^5.22.0` — **MySQL** (`provider = "mysql"`), dev port `3307`, db `tec_management` |
| Validation | zod `^4` (ติดตั้งจริง **4.6.7**) (`backend/src/lib/schemas.ts`) |
| Crypto | bcryptjs `^2.4.3` |
| XML | fast-xml-parser `^5.12.1` (ติดตั้งจริง 5.12.1) |
| Test | Vitest `^5.1.2` |
| Port | 3002 (`dev`/`start` ผ่าน `next -p 3002`) |

> หมายเหตุ: dependency ของ UI (radix-ui, lucide-react, tailwind*, clsx, swr, class-variance-authority) ถูกลบออกจาก `backend/package.json` แล้วในรอบ cleanup (§8) — package.json ปัจจุบันเหลือเฉพาะ backend

### 1.3 สิทธิ์ (RBAC) ที่ใช้จริง
อ้างอิง [backend/src/lib/rbac.ts](backend/src/lib/rbac.ts), [backend/src/lib/apiAuth.ts](backend/src/lib/apiAuth.ts)

| Permission | ADMIN | TECHNICIAN |
| --- | :---: | :---: |
| `maintenance:claim` | ✅ | ✅ |
| `maintenance:complete` | ✅ | ✅ |
| `maintenance:edit` | ✅ | ✅ |
| `asset:edit` | ✅ | ❌ |
| `asset:approve` | ✅ | ❌ |
| `asset:retire` | ✅ | ❌ |
| `location:manage` | ✅ | ❌ |
| `user:manage` | ✅ | ❌ |
| `import:run` | ✅ | ❌ |

ADMIN ผ่านทุก permission โดยอัตโนมัติที่ `requireApiPermission`

Route-level:
- [backend/src/proxy.ts](backend/src/proxy.ts) กันทุก path **ยกเว้น** `_next/static`, `_next/image`, `favicon.ico`, `api/auth`, `api/health`; ถ้าไม่มี session ตอบ `401 {error:"UNAUTHORIZED"}` (คำขอที่มี `Authorization: Bearer` จะถูกปล่อยผ่านให้ route ตรวจ token เอง) (Next 16 เปลี่ยนชื่อ convention จาก `middleware` → `proxy`)
- การยืนยันตัวตน: `Authorization: Bearer <api-token>` (machine-to-machine) หรือ cookie session ของ NextAuth — [backend/src/lib/apiAuth.ts](backend/src/lib/apiAuth.ts)

---

## 2. โครงสร้างโปรเจกต์ (จริง)

```text
.
├── package.json           <- workspace root (workspaces: ["backend"])
├── package-lock.json
├── README.md
├── SPEC.md                <- สัญญากลาง (เจ้าของ: Planner)
├── HANDOFF.md             <- เอกสารนี้
├── .github/workflows/ci.yml
└── backend/
    ├── package.json
    ├── .env.example
    ├── prisma/
    │   ├── schema.prisma            (provider = "mysql")
    │   ├── seed.js
    │   └── migrations/
    │       ├── migration_lock.toml  (provider = "mysql")
    │       └── 20261113000000_init/migration.sql
    ├── src/
    │   ├── app/api/**               <- route handlers ทั้งหมด (ดู §3)
    │   ├── lib/                     <- auth, apiAuth, apiResponse, schemas, rbac, db, parser ...
    │   ├── types/auth.ts
    │   └── proxy.ts                 <- auth gate (เดิมชื่อ middleware.ts, Next 16 deprecate)
    ├── tests/                       <- vitest (schemas / apiAuth / parser)
    └── vitest.config.mts
```

> หมายเหตุสำคัญ: **ไม่มี** โฟลเดอร์ `express-app/`, `mobile/`, ไฟล์ `docker-compose.yml` ใน repo ปัจจุบัน (เอกสารรุ่นเก่าที่อ้างถึงสิ่งเหล่านี้ล้าสมัยแล้ว)

---

## 3. API endpoints (ตรวจจากโค้ดจริง)

Global contract: สำเร็จ = JSON ของ `data` ตรง ๆ; ผิดพลาด = `{error}` (validation เพิ่ม `issues[]`)
ZodError→400, ApiError→status (401/403), malformed JSON body (SyntaxError)→400, P2002→409, P2025→404, อื่น ๆ→500

| Method + Path | auth ที่ใช้จริง |
| --- | --- |
| `POST/GET /api/auth/[...nextauth]` | public (NextAuth) |
| `POST /api/auth/register` | public — **บังคับ role = TECHNICIAN** |
| `GET /api/health` | public |
| `GET /api/assets` | auth |
| `POST /api/assets` | admin |
| `GET /api/assets/[id]` | auth |
| `PUT /api/assets/[id]` | `asset:edit` |
| `POST /api/assets/[id]/approve` | `asset:approve` |
| `POST /api/assets/[id]/reject` | `asset:approve` |
| `POST /api/assets/[id]/retire` | `asset:retire` |
| `GET /api/assets/stats` | auth |
| `GET /api/maintenance` | auth |
| `POST /api/maintenance` | admin |
| `GET /api/maintenance/[id]` | auth |
| `PUT /api/maintenance/[id]` | `maintenance:edit` |
| `POST /api/maintenance/[id]/claim` | `maintenance:claim` |
| `POST /api/maintenance/[id]/complete` | `maintenance:complete` |
| `POST /api/maintenance/[id]/review` | admin |
| `GET/POST /api/maintenance/[id]/components` | GET: auth / POST: `maintenance:edit` |
| `GET /api/maintenance/stats` | auth |
| `GET /api/locations` | auth |
| `POST /api/locations` | `location:manage` |
| `PUT /api/locations/[id]` | `location:manage` |
| `DELETE /api/locations/[id]` | admin (บล็อกถ้ามี asset ใช้งาน) |
| `POST/DELETE /api/locations/[id]/map-image` | `location:manage` |
| `GET/POST /api/users` | admin |
| `GET/PUT /api/users/[id]` | admin |
| `POST /api/users/[id]/deactivate` | admin (บล็อกปิดตัวเอง) |
| `GET/POST /api/users/[id]/permissions` | admin |
| `DELETE /api/users/[id]/permissions/[permission]` | admin |
| `POST /api/import/bradmin` | `import:run` |
| `POST /api/import/bradmin/csv` | `import:run` |
| `GET /api/import/logs` , `GET /api/import/logs/[id]` | admin |
| `GET/POST /api/tokens` | admin (machine-to-machine token) |
| `DELETE /api/tokens/[id]` | admin (revoke token) |

> รายละเอียด body/query ต่อ endpoint อยู่ใน [SPEC.md](SPEC.md) §6.2

---

## 4. ฐานข้อมูล

- provider: **MySQL** ([backend/prisma/schema.prisma](backend/prisma/schema.prisma), [migration_lock.toml](backend/prisma/migrations/migration_lock.toml))
- schema ใช้ **String literals** ไม่ใช่ native enum (values บังคับที่ app layer):
  - Role: `ADMIN` | `TECHNICIAN`
  - AssetType: `PRINTER` | `COMPUTER` | `SCANNER` | `OTHER`
  - MaintenanceStatus: `OPEN` → `IN_PROGRESS` → `COMPLETED` → `REVIEWED` (reject จาก COMPLETED กลับ OPEN)

Models: `User`, `UserPermission`, `Location`, `Asset`, `AssetImage`, `PageCounterLog`, `MaintenanceLog`, `ComponentLog`, `ImportLog`, `AuditLog`, `ApiToken` (รายละเอียดฟิลด์/unique/index ดู SPEC.md §5)

Migration ที่มีจริง: `backend/prisma/migrations/20261113000000_init/migration.sql` + `20261203000000_add_api_token/migration.sql`

State machine ของ ticket:

```mermaid
stateDiagram-v2
    [*] --> OPEN
    OPEN --> IN_PROGRESS : claim
    IN_PROGRESS --> COMPLETED : complete
    COMPLETED --> REVIEWED : admin approve
    COMPLETED --> OPEN : admin reject
    REVIEWED --> [*]
```

---

## 5. วิธีรัน / ตั้งค่าเครื่องใหม่

1. การตั้งค่า env — คัดลอกจาก [backend/.env.example](backend/.env.example) เป็น `backend/.env` (ห้าม commit `.env`):

```env
DATABASE_URL="mysql://appuser:apppassword@127.0.0.1:3307/tec_management"
AUTH_SECRET="<generate: openssl rand -base64 32>"
NEXTAUTH_SECRET="<generate>"
NEXTAUTH_URL="http://localhost:3002"
```

2. เตรียม DB (MySQL ที่ port 3307) แล้ว migrate + seed:

```powershell
cd backend
$env:DATABASE_URL='mysql://appuser:apppassword@127.0.0.1:3307/tec_management'
npx prisma migrate deploy
npm run seed
```

3. รันเซิร์ฟเวอร์ (API):

```powershell
cd backend
npm run dev     # http://localhost:3002
# หรือ production: npm run build ; npm run start
```

4. คำสั่งตรวจคุณภาพ:

```powershell
cd backend
npm run type-check
npm test
npx prisma validate
npm run build
```

> ✅ ยืนยันแล้ว (2026-12-02): เปิด MySQL จริง + `migrate`/`seed` + login + ยิง API ผ่านทุกจุด (ดู §0, §8)

---

## 6. Test ที่มีจริง

โฟลเดอร์ [backend/tests](backend/tests) (Vitest, config = [backend/vitest.config.mts](backend/vitest.config.mts)):

| ไฟล์ | ครอบอะไร |
| --- | --- |
| `schemas.test.ts` | registerSchema ตัด `role` + validation; createAssetSchema; completeMaintenanceSchema; addComponentSchema; createApiTokenSchema (9 tests) |
| `apiAuth.test.ts` | `requireApiAuth` 401, `requireApiAdmin` 403/allow, `requireApiPermission` (ADMIN bypass / 403 / allow / 401) — mock `@/lib/auth` (8 tests) |
| `apiAuthToken.test.ts` | bearer token: resolve/hash lookup, ADMIN 9 perms, unknown/revoked/expired/inactive → 401, ไม่ fallback ไป session, fallback เมื่อไม่มี bearer (10 tests) |
| `apiToken.test.ts` | `generateApiToken`/`hashApiToken`/`apiTokenPrefix` (format, hash, uniqueness) (4 tests) |
| `apiResponse.test.ts` | `handle()` error mapping (ApiError→status, ZodError→400+issues, malformed JSON→400, P2003→400) + `parsePagination` (defaults/skip/clamp 100) + `requireIntParam` (valid/404) (11 tests) |
| `routes.test.ts` | route hardening (mock DB): GET `/api/assets` pagination defaults + cap limit 100, `/api/assets/[id]` id ผิดรูป→404, POST `claim` (404/200/409), POST `permissions` schema→400 (9 tests) |
| `parsers.test.ts` | parseBrAdminCsv (header/rows/null cell/CSV-injection/empty) + parseBrAdminXml (5 tests) |

> ยังไม่มี integration test ที่ต่อ DB จริง — Test เป็น unit/route-level (mock DB) เท่านั้น (56 tests, 7 ไฟล์)

---

## 7. การตัดสินใจสำคัญ (สรุป; ฉบับเต็มใน [DECISIONS.md](backend/DECISIONS.md))

- 2026-12-02 ลบ UI เดิม 43 ไฟล์ เพื่อโฟกัส **เฟสพัฒนา backend** — เป้าหมายโปรเจกต์คือ **เว็บแอป full-stack** (frontend/UI จะทำใหม่ในเฟสถัดไป, ไม่ใช่ "API-only ถาวร")
- 2026-12-03 เปลี่ยนชื่อโฟลเดอร์ `frontend/` → **`backend/`** (เนื้อหาข้างในเป็น backend/API ทั้งหมด); งาน frontend เฟสถัดไปให้สร้าง `frontend/` ใหม่ที่ root
- 2026-12-02 ฐานข้อมูลคือ **MySQL** (แก้เอกสารเดิมที่เขียน Postgres)
- 2026-12-02 `trustHost: true` ใน Auth.js — แก้ปัญหา production login 500 (`UntrustedHost`)
- 2026-12-02 **ตัดเรื่อง deploy/Vercel ออกชั่วคราว** โฟกัส local
- 2026-12-02 test runner = **Vitest** (ติดตั้งแล้ว)
- 2026-12-02 `register` **บังคับ TECHNICIAN** เสมอ (ปิดช่องยกระดับสิทธิ์)
- 2026-12-02 คงการยืนยันตัวตนด้วย **cookie session** (ยังไม่ทำ API token)

---

## 8. งานที่เสร็จแล้วในรอบล่าสุด (2026-12-04)

**Refactor & API hardening (commit `eec96e5`)** — 2026-12-04:
- เพิ่ม helper กลางใน [backend/src/lib/apiResponse.ts](backend/src/lib/apiResponse.ts): `requireIntParam()` (route param ไม่ใช่จำนวนเต็มบวก → 404 แทน 500) และ `parsePagination()` (default `page=1, limit=25`, clamp limit 1..100)
- route ที่รับ `[id]` ทั้งหมดเปลี่ยนมาใช้ `requireIntParam()`; list route (`/api/assets`, `/api/maintenance`) ใช้ `parsePagination()`
- เพิ่ม [backend/src/lib/constants.ts](backend/src/lib/constants.ts) รวมค่าที่ใช้ร่วม (`MAINTENANCE_INCLUDE_FULL`, `SESSION_MAX_AGE_SECONDS`, `ASSET_TYPES`, `MAINTENANCE_STATUSES`) แล้วอ้างใน route/`auth.ts`
- refactor `/api/import/bradmin` และ `/api/import/bradmin/csv` + ปรับ response/error ให้ตรงสัญญา `handle()`
- เพิ่ม test [backend/tests/routes.test.ts](backend/tests/routes.test.ts) (9 tests) → รวมเป็น 56 tests / 7 ไฟล์
- ⚠️ การเปลี่ยนแปลงชุดนี้ **ยังไม่ commit** (ยังอยู่ใน working tree)

**ความถูกต้อง/ความปลอดภัย (Backend)** — ปิดในรอบ 1:
- register ยกระดับสิทธิ์ได้ → ตัด `role` + บังคับ TECHNICIAN
- `/api/health` ถูก middleware กัน → ยกเว้นใน matcher
- endpoint เปลี่ยนข้อมูลที่ใช้แค่ `requireApiAuth` → ผูก permission (`maintenance:complete`, components POST `maintenance:edit`, claim `maintenance:claim`)
- approve/reject/retire asset, map-image, bradmin import → เปลี่ยนจาก `requireApiAdmin` เป็น permission ที่ตรง RBAC (`asset:approve`/`asset:retire`/`location:manage`/`import:run`)
- ลบ `mode: 'insensitive'` ที่ MySQL ไม่รองรับ ในตัวกรองของ `/api/assets`

**Test** — รอบ 2: ตั้ง Vitest + เขียน 22 tests (ผ่านทั้งหมด)

**Data (Backend-Data)** — รอบ 1 line C:
- `backend/prisma/seed.js` เดิมสร้าง page counter + maintenance ticket แบบไม่กันซ้ำ → รัน `npm run seed` ซ้ำจะได้ ticket ซ้ำ
- แก้ให้ idempotent: สร้าง page counter เฉพาะเมื่อยังไม่มี, ข้ามการสร้าง ticket ถ้ามีอยู่แล้ว (ตรวจ `node --check` ผ่าน)
- `lib/db.ts` (singleton) และ migration (`20261113000000_init`) ตรวจแล้วไม่ต้องแก้

**Cleanup & verification** — รอบ 2/3:
- ลบ `backend/src/features/**` (15 ไฟล์) + `lib/utils.ts` + config Tailwind/PostCSS ที่เป็น dead code หลังลบ UI
- ถอด UI deps ออกจาก `backend/package.json` (radix-ui, lucide-react, tailwindcss, tailwind-merge, clsx, swr, class-variance-authority, autoprefixer, postcss)
- E2E กับ MySQL จริงผ่าน: `/api/health`=200 (db ok), no-session=401, admin `/api/users`=200, tech `/api/users`=403, tech `POST /assets/1/approve`=403
- แก้ `npm run lint` ให้ใช้ได้กับ Next 16: ย้ายเป็น **ESLint 9 + flat config** (`backend/eslint.config.mjs`), script = `eslint .` (เดิม `next lint` ถูกตัดออกใน Next 16); hoist `typescript` ไปที่ root เพื่อให้ `typescript-eslint` resolve ได้
- migrate Next 16 deprecation: เปลี่ยน `backend/src/middleware.ts` → `backend/src/proxy.ts` (default export เดิมใช้ได้) — auth gate 401 ยังทำงาน, E2E ยืนยันแล้ว
- security: ลด npm vulnerabilities **13 → 0** (`npm audit fix` แก้ next/sharp/cross-spawn/brace-expansion + bump `fast-xml-parser` เป็น 5.12.1 + อัป `zod` 3→4) — `npm audit --omit=dev` = found 0 vulnerabilities

---

## 9. ปัญหาที่ค้างอยู่ (updated 2026-12-07)

- ~~npm audit เหลือ **1 vulnerability: `zod` (high)**~~ → ✅ **ปิดแล้ว**: อัป `zod` 3→4 (ติดตั้ง 4.6.7) แก้ breaking เฉพาะ `schemas.ts` 2 จุด (`required_error` → `error`) — `npm audit --omit=dev` = **found 0 vulnerabilities**; E2E ยืนยัน ZodError ยังคืน 400 + `issues[]` ถูกต้อง
- ~~Next 16 deprecate **React 18** (Next 17 จะบังคับ React 19)~~ → ✅ **ปิดแล้ว (2026-12-03)**: อัป `react`/`react-dom` 18→**19.3.1** + `@types/react*` ^19; type-check/test 39/39/build (30 routes)/lint ผ่าน; คำเตือน deprecation ใน build หายไป
- `mapImageUrl` และ asset image เก็บเป็น base64 data URL (ไม่ใช่ object storage) — ดู TODO ในโค้ดที่เกี่ยวข้อง
- ~~ไม่มี API token/API key สำหรับ machine-to-machine~~ → ✅ **ทำแล้ว + verify (2026-12-03)**: โมเดล `ApiToken` + `GET/POST /api/tokens`, `DELETE /api/tokens/[id]` (admin); `requireApiAuth` รับ `Authorization: Bearer` (สืบทอด role/permission ของเจ้าของ); apply migration `20261203000000_add_api_token` กับ MySQL จริงแล้ว; E2E 16/16 ผ่าน
- ไม่มี integration test ที่ต่อ DB จริง — มีแต่ unit/route-level test 56 ตัว (mock DB); E2E ทำมือกับ MySQL จริงผ่านแล้ว
- ⚠️ มีการเปลี่ยนแปลงใน working tree ที่ **ยังไม่ commit** (refactor `eec96e5` ต่อยอด: helper, `constants.ts`, `routes.test.ts`) — ต้อง commit ก่อนส่งงาน
- ~~malformed JSON body คืน 500~~ → ✅ **ปิดแล้ว (2026-12-03)**: เพิ่ม branch `SyntaxError` → 400 (`Invalid JSON body`) ใน [backend/src/lib/apiResponse.ts](backend/src/lib/apiResponse.ts) + test `tests/apiResponse.test.ts` (3 tests) — test 39/39 ผ่าน
- ✅ migration `20261203000000_add_api_token` apply กับ MySQL จริงแล้ว (2026-12-03) + E2E API token ผ่าน 16/16
- Prisma migration ใช้ baseline `20261113000000_init` (ตอนแรกเจอ P3005 เพราะ DB มี schema แต่ไม่มีประวัติ migration แก้ด้วย `migrate resolve --applied`)

---

## 10. สิ่งที่ต้องทำต่อ (ordered)

| ลำดับ | งาน | เกณฑ์ผ่าน | หมายเหตุ |
| --- | --- | --- | --- |
| 1 | ~~E2E กับ MySQL จริง (migrate/seed/login + ยิง API)~~ | ✅ ทำแล้ว (2026-12-02) | health=200, 401/403 ถูกต้อง |
| 2 | ~~ตัดสินใจ `backend/src/features/**`~~ | ✅ ลบแล้ว (15 ไฟล์) | dead code |
| 3 | ~~ลบ UI-only dependencies~~ | ✅ ลบแล้ว | build/test/lint ผ่าน |
| 4 | ~~แก้ `npm run lint` ให้ใช้ได้กับ Next 16~~ | ✅ ESLint 9 flat config, 0 error | §11 ข้อ 6 ปิดแล้ว |
| 5 | ~~(ถ้าต้องใช้) เพิ่ม API token สำหรับ client นอกเบราว์เซอร์~~ | ✅ ทำ + E2E 16/16 (2026-12-03) | `Authorization: Bearer`; endpoints `/api/tokens` (admin); migration apply แล้ว |
| 6 | ~~แก้ npm vulnerabilities~~ | ✅ 13 → 0 (รวม zod v4) | `npm audit --omit=dev` = 0 vulnerabilities |
| 7 | ~~migrate `middleware` → `proxy` (Next 16)~~ | ✅ ผ่าน + E2E ยืนยัน | deprecation warning หาย |
| 8 | ~~อัป zod 3→4 ปิด vuln สุดท้าย~~ | ✅ อัปเป็น 4.6.7 + test/E2E ผ่าน | แก้ `required_error`→`error` 2 จุด; ZodError ยังคืน 400 + issues |
| 9 | ~~(ถ้าจำเป็น) อัป React 18→19~~ | ✅ อัปเป็น 19.3.1 + type-check/test/build/lint ผ่าน (2026-12-03) | ลบ deprecation warning ของ Next 16 |
| 10 | ~~malformed JSON body คืน 500~~ | ✅ SyntaxError→400 + 3 tests (2026-12-03) | `handle()` ใน `apiResponse.ts` |
| 11 | **commit งานที่ค้างใน working tree** (helper `requireIntParam`/`parsePagination`, `lib/constants.ts`, `routes.test.ts`, refactor import) | ยังไม่ทำ — `git status` แสดง 15 ไฟล์แก้ + 1 ไฟล์ใหม่ | ยังไม่ commit; type-check/test 56/56/build/lint ผ่านแล้ว |
| 12 | **เริ่มเฟสถัดไป: frontend/UI** | ยังไม่เริ่ม | สร้างโฟลเดอร์ `frontend/` ใหม่ที่ root + เพิ่มใน workspaces; ใช้สัญญา API §6 |

---

## 11. คำสั่งเริ่มงานสำหรับ AI ตัวถัดไป

```text
อ่าน AGENTS.md (backend/) และ SPEC.md (root) ก่อนทุกครั้ง
จากนั้นอ่าน HANDOFF.md แล้วทำ Task ถัดไปตาม §10
รอบนี้ทำเฉพาะขอบเขต backend (backend/) — frontend/UI จะทำในเฟสถัดไป (ยังไม่เริ่ม)
ใช้ข้อมูลจากโค้ดจริงเท่านั้น และระบุชัดว่าอะไรทำเสร็จ/ยังไม่ได้ทำด้วย evidence จากคำสั่งจริง
```

---

## 12. เอกสาร/ไฟล์อ้างอิงที่ควรอ่านต่อ

- [SPEC.md](SPEC.md) — สัญญา API + RBAC + การแบ่งงาน
- [backend/DECISIONS.md](backend/DECISIONS.md), [backend/AGENTS.md](backend/AGENTS.md)
- [backend/prisma/schema.prisma](backend/prisma/schema.prisma)
- [backend/src/lib/auth.ts](backend/src/lib/auth.ts), [backend/src/lib/apiAuth.ts](backend/src/lib/apiAuth.ts), [backend/src/proxy.ts](backend/src/proxy.ts)
- [backend/src/lib/schemas.ts](backend/src/lib/schemas.ts), [backend/src/lib/rbac.ts](backend/src/lib/rbac.ts)
- [.github/workflows/ci.yml](.github/workflows/ci.yml), [README.md](README.md)
