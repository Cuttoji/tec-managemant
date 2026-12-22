# FRONTEND_SPEC.md — Tec Manage (Frontend · เฟสถัดไป)

> เอกสารสัญญา/แผนของงาน **frontend (UI)** — เจ้าของไฟล์: **Planner**
> อัปเดตล่าสุด: 2026-12-19
> เอกสารที่เกี่ยวข้อง: [SPEC.md](SPEC.md) (สัญญา API §6 + RBAC §7), [HANDOFF.md](HANDOFF.md), [backend/AGENTS.md](backend/AGENTS.md)
>
> **สถานะ**: **M4 + M5 เสร็จแล้ว (2026-12-07)** — เฟส frontend ครบทุก milestone (ดูผลตรวจใน §22 และ §23); ต่อด้วย **M6 (Customers + Contracts, §25)**, **Phase 2 (เลขหน้าและนำเข้า BRAdmin, §26)** และ **Phase 3 (สต็อก + เคลม, §27)** และ **Phase 4 (ผูกใบงานกับสต็อก, §28)** และ **Phase 5 (ยืม-คืนเครื่องยืม, §29)** เสร็จแล้ว (2026-12-22)
> **หลักการ**: อ้างจากสัญญา API จริงใน [SPEC.md](SPEC.md) เท่านั้น, **ไม่แก้โค้ด backend** ในเฟสนี้ (แต่ต้องตั้งค่า env `AUTH_URL` ฝั่ง backend — ดู §5 และ §12)

---

## 1. เป้าหมาย

1. สร้าง **เว็บ UI (Next.js)** ให้พนักงาน (ADMIN / ช่าง TECHNICIAN) ใช้งานครบทุกฟีเจอร์ที่มีอยู่ใน API
2. ใช้ **session cookie ของ backend** เป็นกลไกยืนยันตัวตนเดียว (ไม่ทำ auth ใหม่)
3. UI **ภาษาไทยล้วน + dark mode**
4. **RBAC ที่ UI** สอดคล้องกับ [SPEC.md](SPEC.md) §7 — โดย **backend เป็นผู้ตัดสินชั้นสุดท้ายเสมอ** (UI แค่ซ่อน/disable เพื่อ UX)

## 2. ขอบเขต / ไม่ทำในเฟสนี้

| ทำ (เฟสนี้ — frontend) | ไม่ทำในเฟสนี้ |
| --- | --- |
| หน้า UI ครบทุกโมดูล (assets, maintenance, locations, users, import, tokens) + auth + RBAC gate | แก้/เพิ่ม endpoint ของ backend |
| เชื่อมต่อ API ผ่าน rewrites + typed fetch client | แอป mobile แยก / ถ่ายรูป native |
| component test (ตรรกะสำคัญ) + e2e smoke | realtime / offline-first / งาน deploy production |
| Dark mode, ข้อความไทย, responsive พื้นฐาน | เพิ่มฟีเจอร์ธุรกิจใหม่ |

## 3. สถาปัตยกรรม & การเชื่อมต่อ

```mermaid
flowchart LR
  B["Browser<br/>พนักงาน (admin/ช่าง)"] -->|relative /api/*| FE["Next.js frontend :3000<br/>rewrites"]
  FE -->|BACKEND_URL| BE["Next.js backend :3001<br/>api/**"]
  BE --> DB[("MySQL :3002")]
  B -.->|cookie HttpOnly SameSite=Lax| FE
```

- `frontend/` รันพอร์ต **3000** (backend = **3001**)
- เบราว์เซอร์เรียก `/api/*` แบบ **relative** → `next.config` ทำ rewrites ไป backend ผ่าน env `BACKEND_URL` (**ห้าม hardcode ที่อยู่**)

```ts
// frontend/next.config.ts  (แนวทาง)
const backendUrl = process.env.BACKEND_URL ?? 'http://127.0.0.1:3001';
async rewrites() {
  return [{ source: '/api/:path*', destination: `${backendUrl}/api/:path*` }];
}
```

- ผลลัพธ์: cookie ของ backend ถูกมองเป็น **same-origin** → **ไม่ต้องแก้ CORS ที่ backend**
- Cookie คงเป็น **HttpOnly + SameSite=Lax** (Auth.js v5 default) → cookie ไม่ถูกส่งใน cross-site POST
- **CSRF**: อาศัย HttpOnly + SameSite=Lax + CSRF token ของ Auth.js ที่ `/api/auth/callback/credentials` (**ไม่ hardening backend เพิ่ม**)
- backend รับเฉพาะเครือข่ายภายใน (ตามนโยบายความปลอดภัย)

> **ข้อกำหนดฝั่ง backend (config — ไม่ใช่การแก้โค้ด)**: ต้องตั้ง env **`AUTH_URL="http://localhost:3000"`** (origin ของ frontend) และคง `trustHost: true` ([auth.ts](backend/src/lib/auth.ts#L52))
> เหตุผล: rewrite ทำให้ backend เห็น `Host` เป็น `:3001` — ถ้าไม่ตั้ง `AUTH_URL` จะทำให้ `callbackUrl`/redirect และการคำนวณ cookie flags อ้าง `:3001` → **ที่อยู่ backend หลุดถึงเบราว์เซอร์** และ cookie อาจตั้งผิด

## 4. Stack

| ส่วน | เลือกใช้ |
| --- | --- |
| Framework | Next.js 16 (App Router) + React 19 + TypeScript |
| Styling | Tailwind CSS + **shadcn/ui** (บน Radix) |
| Data fetching | **SWR** + typed fetch client (ตัวเดียว), hooks แยกต่อ resource |
| Form/validation | `zod` + `react-hook-form` + `@hookform/resolvers` |
| Theme | `next-themes` (dark mode) |
| Toast | `sonner` |
| Test | Vitest + Testing Library (component) / Playwright (e2e smoke) |
| Port | 3000 (`next -p 3000`) |

## 5. Auth flow (session cookie)

| ขั้น | endpoint | หมายเหตุ |
| --- | --- | --- |
| เริ่ม login | `GET /api/auth/csrf` | รับ `csrfToken` |
| ยืนยันตัวตน | `POST /api/auth/callback/credentials` | form-encoded: `email`, `password`, `csrfToken`, `callbackUrl` **+ header `X-Auth-Return-Redirect: 1`** |
| อ่าน session | `GET /api/auth/session` | คืน `{ user: { id, name, email, role, permissions[] } }` หรือ `null` |
| ออกจากระบบ | `POST /api/auth/signout` | ต้องมี csrfToken **+ `X-Auth-Return-Redirect: 1`** |
| สมัคร | `POST /api/auth/register` | **บังคับ role = TECHNICIAN** เสมอ (ตาม [SPEC.md](SPEC.md) §6.2) — ดูนโยบายการเปิด/ปิดหน้าสมัครใน §17 |

- **ต้องมี `AUTH_URL` ฝั่ง backend** ชี้ origin ของ frontend (ดู §3) — ถ้าไม่ตั้ง callbackUrl/redirect จะชี้ `:3001` และที่อยู่ backend หลุดถึงเบราว์เซอร์
- **`lib/api.ts` ต้องเรียก auth แบบ XHR ไม่ให้เบราว์เซอร์ตาม redirect อัตโนมัติ**:
  - ส่ง header **`X-Auth-Return-Redirect: 1`** ที่ `POST /api/auth/callback/credentials` (และ signout) → ได้ JSON `{ url }` แทน `302`
  - ถ้าไม่ใช้ header นี้ ให้ใช้ `redirect: 'manual'` แล้วอ่าน `Location` เอง
  - **ห้ามให้เกิดการนำทางไป `:3001`** — ถ้าเจอ `Location`/`url` ชี้ `:3001` ให้ถือเป็นบั๊ก (คอนฟิก `AUTH_URL` ผิด)
- **Set-Cookie ต้องครบ**: `HttpOnly`, `SameSite=Lax`, `Path=/` (+ `Secure` เมื่อรันบน HTTPS)
- **ไม่เพิ่ม dependency `next-auth` ใน frontend** — เรียก endpoint ผ่าน fetch client เอง (ลด dependency)
- `lib/api.ts` จัดการ **401 → redirect `/login`** และแจ้ง error กลาง
- หน้า `(app)/**` ถูกป้องกันด้วย guard ฝั่ง client (ตรวจ session ก่อน render)

## 6. RBAC ที่ UI

- `lib/permissions.ts`: helper `has(permission)` / `hasRole('ADMIN')`
- `<PermissionGate permission="asset:approve">…</PermissionGate>` ซ่อน/disable ปุ่มและเมนู
- Permission ที่ใช้ตรงกับ [SPEC.md](SPEC.md) §7: `maintenance:claim|complete|edit`, `stock:view`, `asset:edit|approve|retire`, `location:manage`, `user:manage`, `customer:manage`, `import:run`, `stock:manage`
- **ทุกอย่างเป็น UX เท่านั้น** — backend ยังตรวจสิทธิ์ซ้ำด้วย `requireApiPermission`

## 7. Data layer

- `lib/api.ts` — typed fetch client ตัวเดียว:
  - `credentials: 'include'`, ตั้ง `Content-Type: application/json`, ใช้ path `/api/*` แบบ relative
  - แปลง error ตามสัญญา [SPEC.md](SPEC.md) §6.1 (400/401/403/404/409/500) ให้ข้อความไทยที่อ่านง่าย
  - `401` → redirect `/login`
- `hooks/` แยกต่อ resource: `useSession`, `useAssets`, `useMaintenance`, `useLocations`, `useUsers`, `useImport`, `useTokens`, `useStats`, `useStock`, `useClaims`
- `lib/types.ts` — type ของ response mirror จากสัญญา API (ไม่ import จาก backend โดยตรง)

## 8. UI system

- Layout shell: sidebar + topbar + theme toggle + user menu
- Component พื้นฐาน (shadcn): `button, input, select, table, dialog, dropdown-menu, badge, card, tabs, form, sonner`
- Component กลาง: `data-table` (pagination + filter), `loading`, `error-state`, `empty-state`, `confirm-dialog`
- ข้อความ/ป้ายทั้งหมดเป็น **ภาษาไทย**

## 9. ผังหน้า ↔ endpoint ↔ สิทธิ์

| หน้า | endpoint ที่ใช้ | สิทธิ์ |
| --- | --- | --- |
| `/login` | `POST /api/auth/**` (csrf, callback/credentials, session, signout) | public |
| ~~`/register`~~ | — | **ปิดในเฟสนี้** (ดู §17: ทางเลือก A) |
| `/` (dashboard) | `GET /api/assets/stats`, `GET /api/maintenance/stats` | auth |
| `/assets` | `GET/POST /api/assets` | auth / admin (create) |
| `/assets/[id]` | `GET/PUT /api/assets/[id]`, `approve`/`reject`/`retire`, `page-counters` (GET/POST/PATCH/DELETE), `page-history` | auth / `asset:edit` / `asset:approve` / `asset:retire` / `maintenance:complete` (บันทึกเลขหน้า) / admin (แก้/ลบ) |
| `/maintenance` | `GET/POST /api/maintenance` | auth / admin |
| `/maintenance/[id]` | `GET/PUT`, `claim`, `complete`, `review`, `components` | `maintenance:edit` / `maintenance:claim` / `maintenance:complete` / admin |
| `/locations` | `GET/POST/PUT/DELETE /api/locations`, `map-image` | auth / `location:manage` |
| `/customers` | `GET/POST/PATCH/DELETE /api/customers` | auth / `customer:manage` |
| `/contracts` | `GET/POST/PATCH/DELETE /api/contracts`, `[id]/rates` (ประวัติราคาต่อแผ่น) | auth / `customer:manage` |
| `/users` | `GET/POST/PUT /api/users`, `permissions`, `deactivate` | admin |
| `/import` | `POST /api/import/bradmin(/*csv)`, `GET /api/import/logs` | `import:run` / admin |
| `/tokens` | `GET/POST/DELETE /api/tokens` | admin |
| `/parts` | `GET/POST/PATCH/DELETE /api/parts` (รายการวัสดุ/อะไหล่) | `stock:view` / `stock:manage` |
| `/stock` | `GET /api/stock/locations`, `/stock/balances`, `/stock/movements`, `/stock/low`, `POST /stock/receive`, `/stock/transfer`, `/stock/adjust` | `stock:view` / `stock:manage` (mutate) |
| `/claims` | `GET/POST/PATCH /api/claims` | `stock:view` / `stock:manage` |

## 10. โครงไฟล์ + เจ้าของ

```text
frontend/
├── package.json  tsconfig.json  next.config.ts  postcss.config.mjs
├── tailwind.config.ts  components.json  eslint.config.mjs
├── vitest.config.mts  vitest.setup.ts  playwright.config.ts
├── .env.example                     # BACKEND_URL เท่านั้น (ไม่มี secret)
└── src/
    ├── app/
    │   ├── layout.tsx  globals.css
    │   ├── (auth)/login/page.tsx
    │   └── (app)/                   # guard + shell
    │       ├── layout.tsx  page.tsx (dashboard)
    │       ├── assets/page.tsx  assets/[id]/page.tsx
    │       ├── maintenance/page.tsx  maintenance/[id]/page.tsx
    │       ├── locations/page.tsx  users/page.tsx
    │       ├── customers/page.tsx  contracts/page.tsx
    │       ├── parts/page.tsx  stock/page.tsx  claims/page.tsx
    │       └── import/page.tsx  tokens/page.tsx
    ├── components/{ui,layout,data-table,shared,parts,stock,claims}/**
    ├── hooks/**                     # useAssets, useMaintenance, ...
    └── lib/{api,types,auth,permissions,utils,validators}.ts  providers/providers.tsx
```

| ไฟล์ / โฟลเดอร์ | เจ้าของ agent |
| --- | --- |
| `FRONTEND_SPEC.md` | **Planner** |
| `frontend/src/app/**`, `frontend/src/components/**`, `frontend/src/hooks/**`, `frontend/src/lib/**` | **Frontend-Dev** |
| config ของแอป: `frontend/{package.json, tsconfig.json, next.config.ts, postcss.config.mjs, tailwind.config.ts, components.json, eslint.config.mjs, .env.example}` | **Frontend-Dev** |
| `frontend/tests/**`, `frontend/{vitest.config.mts, vitest.setup.ts, playwright.config.ts}` | **Test Writer** (agent ตัวที่ 9) |
| (root) [package.json](package.json), [.gitignore](.gitignore) | **Frontend-Dev** |
| (root) [.github/workflows/ci.yml](.github/workflows/ci.yml) | **DevOps** |
| — | **QA Reviewer** = ตรวจ/รีวิวเท่านั้น ไม่ถือไฟล์ในเฟสนี้ |

> กฎเหล็ก: **1 ไฟล์ มีเจ้าของเดียว** — ทุกไฟล์ด้านบนมีเจ้าของระบุชัด (ไม่ทับซ้อนกัน); config แอปเป็นของ Frontend-Dev, config ของ test + `tests/**` เป็นของ Test Writer; **ห้ามแก้ทับไฟล์คนอื่น** ถ้าจำเป็นให้รายงาน Planner

### 10.1 ไฟล์เดิมที่ต้องแก้ (root)

| ไฟล์ | เจ้าของ | แก้อะไร |
| --- | --- | --- |
| [package.json](package.json) | **Frontend-Dev** | เพิ่ม `frontend` ใน `workspaces` + scripts (`dev:frontend`, `build:frontend`) |
| [.gitignore](.gitignore) | **Frontend-Dev** | เพิ่ม `frontend/.next`, `frontend/test-results`, `frontend/playwright-report` |
| [.github/workflows/ci.yml](.github/workflows/ci.yml) | **DevOps** | เพิ่ม job frontend (type-check/lint/test/build) |
| [SPEC.md](SPEC.md) | **Planner** | เพิ่มการอ้างอิงถึงเอกสารนี้ + หมายเหตุเฟส frontend |
| [backend/.env.example](backend/.env.example) | **Backend-Auth** | เพิ่ม `AUTH_URL="http://localhost:3000"` (config ไม่ใช่โค้ด — ดู §3/§5) |

## 11. Dependency ที่เพิ่ม (+เหตุผล)

| แพ็กเกจ | เหตุผล |
| --- | --- |
| `next`, `react`, `react-dom`, `typescript`, `@types/*` | แอปพลิเคชัน Next.js |
| `tailwindcss`, `postcss`, `autoprefixer` | styling (เลือก Tailwind + shadcn) |
| `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, `@radix-ui/react-*` | พื้นฐาน shadcn/ui |
| `swr` | data fetching / cache ตามที่ตกลง |
| `zod`, `react-hook-form`, `@hookform/resolvers` | form validation ฝั่ง UI ให้ตรงสัญญา API |
| `next-themes` | dark mode |
| `sonner` | แจ้งเตือน (toast) |
| `@radix-ui/react-dialog` | modal สร้าง/แก้ไขครุภัณฑ์ (เพิ่มใน M1 — ตามแนว shadcn/ui ที่ใช้ Radix อยู่แล้ว) |
| dev: `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `@playwright/test` | test (component + e2e) |

> **ไม่เพิ่ม dependency โดยไม่ระบุเหตุผล** ตาม [backend/AGENTS.md](backend/AGENTS.md)

## 12. Environment variables

- `frontend/.env.example` (commit ได้) — เก็บเฉพาะ:

```env
BACKEND_URL="http://127.0.0.1:3001"
```

- **ไม่มี secret ใน frontend**
- `.env` / `.env.local` **ห้าม track** — [.gitignore](.gitignore) เดิมคลุมไว้แล้ว (`.env`, `.env.local`, `.env.*.local`)
- ห้ามอ่าน/พิมพ์ค่าในไฟล์ `.env` ลงแชตหรือ report

## 13. Testing

| ระดับ | ขอบเขต | สถานะ |
| --- | --- | --- |
| **component test** (Vitest + RTL) | ตรรกะสำคัญเท่านั้น: ตาราง (sort/paginate), ตัวกรอง, สถานะ loading/error/empty, nav/RBAC, dashboard, maintenance forms/images/history, customers/contracts + ราคาต่อแผ่น, page counters + กราฟ, parts/stock/claims + แบนเนอร์ของใกล้หมด | ✅ 36 ไฟล์ / 232 tests (current; §24 maintenance, §25 customers/contracts + ราคาต่อแผ่น, §26 page counters, §27 สต็อก+เคลม) |
| **e2e smoke** (Playwright) | เส้นทางหลักเท่านั้น: login → เปิดหน้าหลัก → ค้นหา/กรอง → เคส 401 redirect ไป `/login` (ไม่ต้องครบทุกหน้า) | ✅ 2 ไฟล์ / 7 tests รันกับ backend จริง + seed (§23) |

- e2e ใช้ `frontend/playwright.config.ts` + `frontend/e2e/**` — สตาร์ท backend `:3001` และ frontend `:3000` เองผ่าน `webServer` (`reuseExistingServer: true`); รันด้วย `npm run test:e2e --workspace=frontend`
- CI job `e2e` (§.github/workflows/ci.yml) ตั้ง MySQL service → migrate → `npm run seed` → ติดตั้ง Chromium → รัน e2e

## 14. Milestones

| เฟส | ขอบเขต | เกณฑ์ผ่าน |
| --- | --- | --- |
| **M0** Foundation ✅ | scaffold `frontend/` + rewrites + `lib/api.ts` + login/logout + `(app)` shell + theme + RBAC gate + ตั้ง `AUTH_URL` ฝั่ง backend | ✅ ผ่าน (2026-12-07) — ดู §18 |
| **M1** Assets ✅ | list (filter/paginate) + detail + create/edit + approve/reject/retire | ✅ ผ่าน (2026-12-07) — ดู §19 |
| **M2** Maintenance ✅ | list/detail + create + claim→complete→review + components | ✅ ผ่าน (2026-12-07) — ดู §20 |
| **M3** Locations + Users ✅ | location CRUD + map image; user management + permissions + deactivate | ✅ ผ่าน (2026-12-07) — ดู §21 |
| **M4** Import + Tokens ✅ | อัป BRAdmin (CSV/XML) + ดู log; จัดการ API token | ✅ ผ่าน (2026-12-07) — ดู §22 |
| **M5** Polish & QA ✅ | loading/error/empty state ครบ, responsive, a11y, component + e2e test | ✅ ผ่าน (2026-12-07) — ดู §23 |
| **M6** Customers + Contracts ✅ | list + create/edit/delete ลูกค้าและสัญญา, gate ตาม `customer:manage`, ลบบล็อกเมื่อมีความสัมพันธ์กับครุภัณฑ์/สถานที่ | ✅ ผ่าน — frontend type-check/lint/test ผ่าน; `customer:manage` เพิ่มใน RBAC |

## 15. Definition of Done (UI)

- [x] `frontend`: `type-check` / `lint` / `test` / `build` ผ่าน
- [x] login / logout / session ทำงานผ่าน cookie (ไม่ต้อง CORS)
- [x] guard หน้า `(app)/**` + เคส 401 redirect ไป `/login` ถูกต้อง
- [x] RBAC gate ที่ UI ตรงกับ [SPEC.md](SPEC.md) §7
- [x] ทุก response/error แสดงตามสัญญา [SPEC.md](SPEC.md) §6.1
- [x] UI ภาษาไทยล้วน + dark mode
- [x] ไม่มีหน้า/เมนู `/register` (ตาม §17 ทางเลือก A)
- [x] ไม่มี secret ในโค้ด/ไฟล์ track; `.env` ไม่ถูก commit
- [x] report ระบุชัดว่าอะไรทดสอบแล้ว/ยังไม่ได้ทดสอบ

## 16. สมมติฐาน & ความเสี่ยง

1. backend รันพอร์ต 3001 และเปิด `/api/auth/*` ตามเดิม (auth gate ยกเว้น `api/auth`, `api/health`)
2. **ต้องตั้ง `AUTH_URL="http://localhost:3000"` ฝั่ง backend** (§3/§5) — ถ้าไม่ตั้ง Auth.js จะสร้าง URL อ้าง `:3001` (ที่อยู่ backend หลุด) และ cookie flags อาจผิด
3. rewrites ส่ง cookie/`Set-Cookie` ผ่านได้ (ผลของ Next same-origin proxy) — **เกณฑ์ผ่าน M0 (บังคับ)**: login จริงแล้ว **ไม่มี redirect/URL ไป `:3001`** และ `Set-Cookie` มี `HttpOnly` + `SameSite=Lax` + `Path=/` ครบ
4. ยังไม่ตัดสินใจ deploy — โฟกัส local; ใน production ต้องตั้ง `BACKEND_URL` (frontend) และ `AUTH_URL` (backend) ให้ชี้โดเมนจริง
5. "สัญญา DOM" (`data-testid`) ถูกนิยามแล้วและเสถียร — สรุปครบใน §19.3 / §20.3 / §21.4 / §22.4 / §23.4; e2e พึ่งพา id เหล่านี้

## 17. นโยบายหน้าสมัคร (Register)

`POST /api/auth/register` ([route.ts](backend/src/app/api/auth/register/route.ts)) เป็น public route แต่ตอบ 403 โดยค่าเริ่มต้น; ต้องตั้ง `ALLOW_SELF_REGISTER=true` ใน backend จึงสมัครได้ โดยผู้สมัครเป็น `TECHNICIAN` และได้ default permissions

ตัวเลือก (ต้องยืนยัน):

| ทางเลือก | ผล | ต้องแก้ backend? |
| --- | --- | --- |
| **A. ปิดหน้าสมัครใน UI** — ไม่แสดงเมนู/หน้า `/register` ให้ admin สร้าง user ผ่าน `/api/users` แทน | ปลอดภัยสุด, ไม่แตะ backend | ไม่ |
| **B. ต้องให้ admin อนุมัติก่อน** — สมัครแล้ว `isActive=false` รอ admin เปิดใช้งาน | ปลอดภัย แต่ต้องแก้ `register/route.ts` | ใช่ |
| **C. เปิดตามเดิม** — ตั้งใจให้ self-register ได้ (ภายในองค์กร) | สะดวกสุด แต่ใครในเครือข่ายก็เข้าได้ | ไม่ |

**นโยบายปัจจุบัน: ✅ ปิดหน้าสมัครใน UI และปิด API self-registration โดยค่าเริ่มต้น**
- ไม่สร้างหน้า/เมนู `/register`; ผู้ใช้ใหม่ให้ **ADMIN สร้างผ่าน `/api/users`** เท่านั้น
- หากต้องเปิด API สมัครเอง ผู้ดูแลต้องตั้ง `ALLOW_SELF_REGISTER=true` อย่างชัดเจน
- อัปเดตผังหน้า (§9) และโครงไฟล์ (§10) ตามแล้ว

## 18. ผลตรวจ M0 (2026-12-07)

### 18.1 Static checks (`frontend/`)

| คำสั่ง | ผล |
| --- | --- |
| `npm run type-check --workspace=frontend` | ✅ ผ่าน (ไม่มี type error) |
| `npm run lint --workspace=frontend` | ✅ ผ่าน (ESLint 9 flat config) |
| `npm run test --workspace=frontend` | ✅ ผ่าน **7/7** (`permission-gate.test.tsx` 5 + `login-form.test.tsx` 2) |
| `npm run build --workspace=frontend` | ✅ ผ่าน — 8 routes: `/`, `/login`, `/assets`, `/maintenance`, `/locations`, `/users`, `/import`, `/tokens` |

### 18.2 Live login ผ่าน rewrites (เกณฑ์บังคับ §16.3)

รัน backend (:3001, ตั้ง `AUTH_URL`/`NEXTAUTH_URL = http://localhost:3000`) + frontend (:3000) แล้วยิง login flow ผ่าน rewrites `:3000/api/*`:

1. `GET /api/auth/csrf` → ได้ `csrfToken` (ความยาว 64)
2. `POST /api/auth/callback/credentials` (form-encoded + `X-Auth-Return-Redirect: 1`)
   - `HTTP/1.1 200 OK`
   - body `{"url":"http://localhost:3000/"}`
   - `location: http://localhost:3000/`
  - **ไม่มีการอ้าง `:3001`** ✅ ตรงเกณฑ์ §16.3
3. `Set-Cookie` → `authjs.session-token=…; Path=/; HttpOnly; SameSite=Lax` ✅ ครบ `HttpOnly` + `SameSite=Lax` + `Path=/`
4. `GET /api/auth/session` → `{"user":{"name":"Admin User","email":"admin@demo.com","id":"1","role":"ADMIN","permissions":[…9 รายการ]}}` ✅

**สรุป**: M0 ผ่านเกณฑ์ทั้งหมด — login จริงไม่หลุดไป `:3001`, cookie flags ครบ, session ส่ง `role` + `permissions` ตาม RBAC (§6)

### 18.3 ยังไม่ได้ทดสอบใน M0 (ยกไป M1+)

- e2e smoke (Playwright) — ยังไม่ตั้งค่า/เขียน (ตาม §13 จะทำใน M5)
- หน้า Assets และหน้าอื่น ๆ ยังเป็น placeholder (`page-placeholder.tsx`) — รอ M1-M4

## 19. ผลตรวจ M1 — Assets (2026-12-07)

### 19.1 สิ่งที่ทำ

| ส่วน | รายละเอียด |
| --- | --- |
| `/assets` (list) | ตาราง + ตัวกรอง (ค้นหา `q` แบบ debounce, ประเภท, ที่ตั้ง, รอตรวจสอบ, สถานะ) + แบ่งหน้า; ปุ่ม "เพิ่มครุภัณฑ์" เฉพาะ ADMIN + modal สร้าง |
| `/assets/[id]` (detail) | แสดงข้อมูล + `location` + `pageCounters`; แก้ไข (`asset:edit`), อนุมัติ/ปฏิเสธ (`asset:approve` เมื่อ `needsReview`), ปลดระวาง (`asset:retire`) — ซ่อนปุ่มตามสิทธิ์ด้วย `has(user, …)` |
| components | `ui/dialog.tsx`, `data-table/data-table.tsx`, `assets/{asset-table,asset-filters,asset-form}.tsx` |
| hooks/lib | `useAssets` เพิ่ม `create/update/approve/reject/retire`; `types.ts` ขยาย `Asset`/`AssetDetail`/`PageCounter`; `validators.ts` เพิ่ม `assetSchema` |
| dependency | เพิ่ม `@radix-ui/react-dialog` (เหตุผลใน §11) |

### 19.2 Static checks (`frontend/`)

| คำสั่ง | ผล |
| --- | --- |
| `npm run type-check --workspace=frontend` | ✅ ผ่าน |
| `npm run lint --workspace=frontend` | ✅ ผ่าน |
| `npm run test --workspace=frontend` | ✅ ผ่าน **32/32** (เดิม 7 + ใหม่ 25: `asset-table` 13 + `asset-filters` 12) |
| `npm run build --workspace=frontend` | ✅ ผ่าน — 10 routes รวม `/assets` (static) และ `/assets/[id]` (dynamic) |

### 19.3 DOM contract สำหรับ e2e (§16 ข้อ 5)

เพิ่ม `data-testid`: `assets-page`, `asset-table`, `asset-row`, `asset-filters`, `asset-search`, `asset-type-filter`, `asset-location-filter`, `asset-status-filter`, `asset-needsreview-filter`, `asset-create-button`, `asset-form`, `asset-form-submit`, `asset-edit-button`, `asset-approve-button`, `asset-reject-button`, `asset-retire-button`, `asset-pagination-prev`, `asset-pagination-next`

### 19.4 ยังไม่ได้ทดสอบ (ยกไป M5)

- e2e smoke (Playwright) ที่ยิงกับ backend จริง (ล็อกอิน → `/assets` → ค้นหา/กรอง → เคส 401) — ยังไม่เขียน
- การยิง mutate จริงกับ API (create/update/approve/reject/retire) ทดสอบเฉพาะระดับ component/handler

## 20. ผลตรวจ M2 — Maintenance (2026-12-07)

### 20.1 สิ่งที่ทำ

| ส่วน | รายละเอียด |
| --- | --- |
| `/maintenance` (list) | ตาราง + ตัวกรอง (สถานะ, ช่วงวันที่ `dateFrom`/`dateTo`) + แบ่งหน้า; ปุ่ม "เปิดงานซ่อมใหม่" เฉพาะ ADMIN + modal (เลือกครุภัณฑ์ + อาการ) — ไม่มีช่องค้นหา `q` เพราะ backend ไม่รองรับ |
| `/maintenance/[id]` (detail) | ข้อมูลงาน + ครุภัณฑ์/ที่ตั้ง + ผู้แจ้ง/ช่างผู้รับ/ผู้ตรวจสอบ + อะไหล่ (`components`); ปุ่มตามสถานะ: รับงาน (`maintenance:claim`), ปิดงาน (`maintenance:complete` **เฉพาะช่างผู้รับ**), อนุมัติ/ตีกลับ (ADMIN), แก้ไขรายละเอียด (`maintenance:edit`) |
| components | `maintenance/{maintenance-table,maintenance-filters,maintenance-form,complete-form,review-form,components-panel,asset-picker}.tsx` |
| hooks/lib | `useMaintenance` เพิ่ม `useMaintenanceComponents` + `create/claim/complete/review/updateDetails/addComponent`; `types.ts` เพิ่ม `MaintenanceFull`/`ComponentLog`/`SummaryUser`; `validators.ts` เพิ่ม schema 4 ตัว |
| dependency | ไม่เพิ่มใหม่ (ใช้ `@radix-ui/react-dialog` จาก M1) |

**จุดที่แก้ให้ตรง backend**: ปุ่ม "ปิดงาน" gate ด้วย `user.id === technician.id` เท่านั้น (เดิมเผื่อ ADMIN) เพราะ `POST /maintenance/[id]/complete` บังคับ `technicianId === user.id` — ADMIN ที่ไม่ใช่ช่างผู้รับจะได้ 409

### 20.2 Static checks (`frontend/`)

| คำสั่ง | ผล |
| --- | --- |
| `npm run type-check --workspace=frontend` | ✅ ผ่าน |
| `npm run lint --workspace=frontend` | ✅ ผ่าน |
| `npm run test --workspace=frontend` | ✅ ผ่าน **59/59** (เดิม 32 + ใหม่ 27: `maintenance-table` 14 + `maintenance-filters` 8 + `review-form` 5) |
| `npm run build --workspace=frontend` | ✅ ผ่าน — 11 routes รวม `/maintenance` (static) และ `/maintenance/[id]` (dynamic) |

### 20.3 DOM contract สำหรับ e2e (§16 ข้อ 5)

เพิ่ม `data-testid`: `maintenance-page`, `maintenance-table`, `maintenance-row`, `maintenance-filters`, `maintenance-status-filter`, `maintenance-date-from`, `maintenance-date-to`, `maintenance-create-button`, `maintenance-form`, `maintenance-form-submit`, `maintenance-pagination-prev`, `maintenance-pagination-next`, `maintenance-detail-page`, `maintenance-claim-button`, `maintenance-complete-button`, `maintenance-complete-form`, `maintenance-edit-button`, `maintenance-edit-form`, `maintenance-approve-button`, `maintenance-reject-button`, `maintenance-review-form`, `maintenance-component-list`, `maintenance-component-form`, `maintenance-component-add`

### 20.4 ยังไม่ได้ทดสอบ (ยกไป M5)

- e2e smoke (Playwright) กับ backend จริง — โดยเฉพาะ state machine ครบวง (`OPEN → IN_PROGRESS → COMPLETED → REVIEWED` และ reject → `OPEN`) และเคส 409 (รับงานซ้ำ / ปิดงานโดยไม่ใช่ช่างผู้รับ)
- การยิง mutate จริงกับ API — ทดสอบเฉพาะระดับ component/handler

> หมายเหตุ: `MaintenanceStats` ใน `types.ts` มีฟิลด์ `total` แต่ `GET /api/maintenance/stats` ของ backend คืน `{open,inProgress,completed,reviewed}` เท่านั้น — ยังไม่มีการใช้งานฟิลด์นี้; บันทึกไว้ให้ตรวจตอน M5/dashboard

## 21. ผลตรวจ M3 — Locations + Users (2026-12-07)

### 21.1 สิ่งที่ทำ

| ส่วน | รายละเอียด |
| --- | --- |
| `/locations` | ตาราง (ชื่อ, อาคาร, ชั้น, จำนวนครุภัณฑ์, แผนที่) + เพิ่ม/แก้ไข (`location:manage`) + อัป/ลบแผนที่ (`location:manage`) + ลบ (**ADMIN เท่านั้น**, จัดการ 409 เมื่อมีครุภัณฑ์ผูกอยู่) |
| `/users` | ตาราง (ชื่อ, อีเมล, บทบาท, ทักษะหลัก, สิทธิ์) + เพิ่ม/แก้ไข + จัดการสิทธิ์ (grant/revoke เฉพาะ `GRANTABLE_PERMISSIONS`, default ห้ามถอน) + ปิดการใช้งาน (จัดการ 400 เมื่อปิดตัวเอง) — gate เป็น ADMIN ทั้งหน้า |
| components | `locations/{location-table,location-form,map-image-cell}.tsx`, `users/{user-table,user-form,user-permissions-panel}.tsx` |
| hooks/lib | `useLocations`/`useUsers` + mutation helpers; `types.ts` เพิ่ม `LocationWithCount` + `User.primarySkill/createdAt`; `validators.ts` เพิ่ม `locationSchema`/`userCreateSchema`/`userUpdateSchema` + ค่าคงที่ `GRANTABLE_PERMISSIONS`/`DEFAULT_TECHNICIAN_PERMISSIONS` |
| dependency | ไม่เพิ่มใหม่ |

### 21.2 บั๊กที่แก้ + config ที่เพิ่ม

- **แก้บั๊ก shape ของ hook (M0)**: `useLocations`/`useUsers` เดิมประกาศผลลัพธ์เป็น array แต่ backend คืน `{ items: [...] }` — `useLocations` ถูกใช้ใน Assets แล้วจึงเป็นบั๊กตอนรัน; แก้ให้ unwrap `items` และคืน array
- **เพิ่ม rewrite `/uploads/:path*`** ใน `next.config.ts` (reuse `backendUrl` const) เพื่อให้รูปแผนที่ (`/uploads/maps/...` ซึ่งเสิร์ฟโดย backend) แสดงบน origin เดียวกัน (:3000) — same-origin, ไม่ hardcode ที่อยู่

### 21.3 Static checks (`frontend/`)

| คำสั่ง | ผล |
| --- | --- |
| `npm run type-check --workspace=frontend` | ✅ ผ่าน |
| `npm run lint --workspace=frontend` | ✅ ผ่าน (0 error/0 warning — เคลียร์ warning `no-img-element` ในไฟล์ test ของ mock `next/image`) |
| `npm run test --workspace=frontend` | ✅ ผ่าน **99/99** (12 ไฟล์; เดิม 59 + ใหม่ 40: `location-table` 11, `user-table` 12, `user-permissions-panel` 8, `location-form` 4, `user-form` 5) |
| `npm run build --workspace=frontend` | ✅ ผ่าน — 11 routes รวม `/locations` (static) และ `/users` (static) |

### 21.4 DOM contract สำหรับ e2e (§16 ข้อ 5)

- Locations: `locations-page`, `location-table`, `location-row`, `location-add-button`, `location-form`, `location-form-submit`, `location-edit-button`, `location-delete-button`, `location-map-input`, `location-map-delete-button`, `location-map-image`
- Users: `users-page`, `user-table`, `user-row`, `user-add-button`, `user-form`, `user-form-submit`, `user-edit-button`, `user-deactivate-button`, `user-permissions-panel`, `permission-toggle-<permission>`

### 21.5 ยังไม่ได้ทดสอบ (ยกไป M5)

- อัปโหลด/แสดงแผนที่จริงผ่าน rewrite `/uploads` กับ backend :3001 (ทดสอบได้แค่ระดับ component) — ต้องทดสอบกับ backend จริงใน M5
- พฤติกรรม 409 (ลบสถานที่ที่มีครุภัณฑ์) และ 400 (ปิดการใช้งานตัวเอง) กับ API จริง — ทดสอบเฉพาะการแสดง toast ที่ระดับ component

## 22. ผลตรวจ M4 — Import + Tokens (2026-12-07)

### 22.1 สิ่งที่ทำ

| ส่วน | รายละเอียด |
| --- | --- |
| `/import` | อัปโหลดไฟล์ BRAdmin (เลือกไฟล์ `.csv`/`.xml`) → เลือก endpoint อัตโนมัติตามนามสกุล + แสดงผลลัพธ์ (`parsed`/`unmatchedCount`); ตารางประวัติ log พร้อม pagination **เฉพาะ ADMIN** (gate อัปโหลดตาม `import:run`) |
| `/tokens` | ตาราง API token (ชื่อ, คำนำหน้า, สถานะ, ใช้ล่าสุด, หมดอายุ, สร้างเมื่อ) + ออก token ใหม่ (แสดง plaintext ครั้งเดียวใน dialog) + เพิกถอน (ยืนยันก่อน) — gate เป็น ADMIN ทั้งหน้า |
| components | `import/{import-uploader,import-log-table}.tsx`, `tokens/{token-table,token-form,token-secret-dialog}.tsx` |
| hooks/lib | `useImport`/`useTokens`; `api.ts` เพิ่ม `api.postText` + `rawBody`/`contentType` (import รับ raw text); `types.ts` แก้ `ImportLog` ให้ตรง backend (`parsed: string\|null`, มี `filePath`/`createdBy`) + `ApiToken.userId`; `validators.ts` เพิ่ม `apiTokenSchema` (+ `ApiTokenInput`/`ApiTokenFormValues`) |
| dependency | ไม่เพิ่มใหม่ |

### 22.2 บั๊กที่แก้ + ช่องว่างที่ปิด

- **แก้บั๊ก shape ของ hook**: `useImport`/`useTokens` เดิมประกาศผลลัพธ์เป็น array แต่ backend คืน `{ items: [...] }` (`/api/tokens` ไม่มี pagination) — แก้ให้ unwrap `items`
- **แก้ type ผิด**: `ImportLog.parsed` เดิมเป็น `number` แต่ backend เก็บ JSON string (`@db.Text`) — แก้เป็น `string\|null` และเพิ่ม helper `parsedDeviceCount()` parse อย่างปลอดภัย
- **ปิดช่องว่าง transport**: `api.ts` บังคับ `JSON.stringify` ทุก body แต่ import endpoint รับ raw XML/CSV (`req.text()`) — เพิ่ม `api.postText(path, text, contentType)` และ `rawRequest` ส่ง raw body เมื่อมี `rawBody`
- **แยกสิทธิ์หน้า /import** ให้ตรง backend: อัปโหลดตาม `import:run`, ตาราง log เฉพาะ ADMIN (GET `/api/import/logs` เป็น admin เท่านั้น)

### 22.3 Static checks (`frontend/`)

| คำสั่ง | ผล |
| --- | --- |
| `npm run type-check --workspace=frontend` | ✅ ผ่าน |
| `npm run lint --workspace=frontend` | ✅ ผ่าน (0 error/0 warning) |
| `npm run test --workspace=frontend` | ✅ ผ่าน **120/120** (15 ไฟล์; เดิม 99 + ใหม่ 21: `token-table` 9, `import-log-table` 7, `token-form` 5) |
| `npm run build --workspace=frontend` | ✅ ผ่าน — 11 routes รวม `/import` (static) และ `/tokens` (static) |

### 22.4 DOM contract สำหรับ e2e (§16 ข้อ 5)

- Import: `import-page`, `import-uploader`, `import-file-input`, `import-submit-button`, `import-result`, `import-log-table`, `import-log-row`, `import-pagination-prev`, `import-pagination-next`
- Tokens: `tokens-page`, `token-table`, `token-row`, `token-add-button`, `token-revoke-button`, `token-revoke-confirm`, `token-form`, `token-form-submit`, `token-secret`, `token-secret-close`

### 22.5 ผล E2E กับ backend จริง (2026-12-07)

ข้อมูลทดสอบ: `backend/DATA/DevicesList 11-69.xlsx` (BRAdmin export) แปลงเป็น CSV 192 อุปกรณ์ (คอลัมน์ IP Address / Serial Number / Total Page Count / Color Page Count / Monochrome Page Count) — รันกับ MySQL :3002 + backend :3001

| ขั้นตอน | ผล |
| --- | --- |
| `GET /api/health` | ✅ 200 (`db.status:"ok"`) |
| login `admin@demo.com` (NextAuth credentials) | ✅ 302 + session cookie; session = ADMIN + 9 permissions |
| `GET /api/import/logs` (ไม่มี cookie) | ✅ 401 `UNAUTHORIZED` |
| `POST /api/import/bradmin/csv` (raw CSV 192 อุปกรณ์) | ✅ 200 `{ ok:true, file, unmatchedCount:0 }` |
| ยืนยันระดับ DB | ✅ serial จาก CSV **192/192** อยู่ใน DB; asset total = 217; ImportLog ใหม่ถูกสร้าง |
| `GET /api/import/logs` | ✅ 200 `total:2` รายการล่าสุด filename ตรงกับที่อัปโหลด |
| `POST /api/tokens` `{ name, expiresInDays:30 }` | ✅ 201 คืน `id`/`prefix` (`tec_…`) + plaintext `token` ครั้งเดียว |
| `GET /api/users` ด้วย `Authorization: Bearer <token>` | ✅ 200 (สืบทอดสิทธิ์ ADMIN) |
| `DELETE /api/tokens/{id}` | ✅ 200 `isActive:false` |
| `GET /api/users` ด้วย token ที่ revoke แล้ว | ✅ 401 `Invalid API token` |
| `GET /api/tokens` | ✅ 200 list ไม่มี plaintext (ตรวจไม่พบ secret รั่ว) |
| `POST /api/import/bradmin` , `/csv` body ว่าง | ✅ 400 `Missing XML body` / `Missing CSV body` |

### 22.6 ยังไม่ได้ทดสอบ

- UI จริงบนเบราว์เซอร์ (อัปโหลดผ่าน `<input type="file">` + คลิกปุ่ม) — ยืนยัน transport/สัญญา API ที่ระดับ HTTP แล้ว แต่ยังไม่มี browser automation
- การอัปโหลดไฟล์ **.xml** BRAdmin จริง — ทดสอบเฉพาะ CSV (endpoint XML ตรวจแค่เคส body ว่าง)

## 23. ผลตรวจ M5 — Polish & QA (2026-12-07)

### 23.1 สิ่งที่ทำ

| ด้าน | รายละเอียด |
| --- | --- |
| **ช่องว่างที่ปิด** | (1) จอ <768px ไม่มีเมนูนำทาง (sidebar ซ่อนด้วย `md:block` ไม่มีตัวแทน) → เพิ่ม `MobileNav`; (2) dashboard ยังเป็น placeholder `—` → ต่อ stats จริง; (3) type drift `AssetStats`/`MaintenanceStats` |
| **Dashboard จริง** | `src/components/dashboard/dashboard-stats.tsx` ใช้ `useAssetStats()`/`useMaintenanceStats()` + LoadingState/ErrorState → 4 การ์ด: ครุภัณฑ์ทั้งหมด (`total`), รอตรวจสอบ (`needsReview`), งานซ่อมที่เปิดอยู่ (`open+inProgress`), งานซ่อมที่เสร็จแล้ว (`completed+reviewed`) |
| **Responsive** | MobileNav แสดงเฉพาะ `md:hidden`; การ์ด dashboard เป็น grid `sm:grid-cols-2 lg:grid-cols-4`; ปุ่มเมนูผู้ใช้/ธีมยังอยู่บนจอเล็ก |
| **a11y** | `aria-label` ที่ปุ่ม MobileNav (`เปิดเมนูนำทาง`) และปุ่ม user-menu (`เมนูผู้ใช้`); `aria-current="page"` ที่เมนู active (ทั้ง sidebar และ mobile) |
| **nav รวมศูนย์** | ดึง `NAV_ITEMS`/`navItemsForUser`/`isActivePath` ไป `src/lib/nav.ts` ใช้ร่วม sidebar + mobile-nav (testId เดิม `nav-*` คงไว้) |
| **component test** | เพิ่มใหม่ 3 ไฟล์: `tests/nav.test.ts` (7), `tests/mobile-nav.test.tsx` (4), `tests/dashboard-stats.test.tsx` (3) |
| **e2e** | Playwright 2 ไฟล์: `e2e/auth.spec.ts` (4), `e2e/assets.spec.ts` (3) รันกับ backend จริง + seed |
| **CI** | เพิ่ม job `e2e` ใน `.github/workflows/ci.yml` (MySQL service → migrate → `npm run seed` → Chromium → `test:e2e` → อัป report) |

### 23.2 ช่องว่างที่ปิด + type drift

- **type drift** (`src/lib/types.ts`): `AssetStats` เดิมมี `byType` ที่ backend ไม่คืน; `MaintenanceStats` เดิมมี `total` เกินมา → ปรับให้ตรง `GET /api/assets/stats` = `{total,needsReview,active,retired}` และ `GET /api/maintenance/stats` = `{open,inProgress,completed,reviewed}` (ปิดข้อสังเกตค้างใน §20)
- **mobile nav**: เดิมตารางเมนู hardcode ใน sidebar และซ่อนทั้งบล็อกบนจอเล็ก → แยกเป็น `lib/nav.ts` + `MobileNav` (DropdownMenu) เพื่อให้จอเล็กนำทางได้ครบตามสิทธิ์

### 23.3 Static checks (`frontend/`)

| คำสั่ง | ผล |
| --- | --- |
| `npm run type-check --workspace=frontend` | ✅ ผ่าน |
| `npm run lint --workspace=frontend` | ✅ ผ่าน (0 error/0 warning) |
| `npm run test --workspace=frontend` | ✅ ผ่าน **134/134** (18 ไฟล์; เดิม 120 + ใหม่ 14: `nav` 7, `mobile-nav` 4, `dashboard-stats` 3) |
| `npm run build --workspace=frontend` | ✅ ผ่าน — 11 routes (ไม่เปลี่ยนจาก M4) |
| `npm run test:e2e --workspace=frontend` | ✅ ผ่าน **7/7** (กับ backend `:3001` + MySQL `:3002` + seed) |

### 23.4 DOM contract ใหม่สำหรับ e2e (§16 ข้อ 5)

- Dashboard: `dashboard-stat-total`, `dashboard-stat-needs-review`, `dashboard-stat-open-maintenance`, `dashboard-stat-completed-maintenance`
- Mobile nav: `mobile-nav-trigger`, `mobile-<nav-*>` (เช่น `mobile-nav-dashboard` … `mobile-nav-tokens`) + `aria-current="page"`
- คงเดิม: `nav-*` (sidebar), `login-*`, `dashboard-page`, `user-menu`

### 23.5 ยังไม่ได้ทดสอบ

- การแสดงผล responsive บนอุปกรณ์/เบราว์เซอร์จริง (ตรวจด้วย jsdom + Playwright viewport default; เคส <768px ยืนยันแค่โครงสร้าง component)
- dark mode บนเบราว์เซอร์จริง (มี next-themes ตั้งแต่ M0; ยังไม่มี e2e ยืนยันการสลับธีม)
- การอัปโหลดไฟล์ BRAdmin `.xml` จริง (สืบเนื่องจาก §22.6)

## 24. Phase 1 — Maintenance details, images, and timeline (2026-12-17)

- ฟอร์มเปิดงานเพิ่มชื่อและช่องทางติดต่อผู้แจ้ง; ฟอร์มปิดงานบันทึกค่าใช้จ่าย; แก้ค่าใช้จ่ายได้ภายหลังเฉพาะงานที่ `COMPLETED`
- หน้ารายละเอียดงานมีแกลเลอรีรูป JPG/PNG/WebP (ไม่เกิน 5 MiB ต่อรูป) และ timeline จาก AuditLog เรียงเวลาเก่าไปใหม่
- `data-testid` ใหม่: `maintenance-images-panel`, `maintenance-image-upload-form`, `maintenance-image-file`, `maintenance-image-caption`, `maintenance-image-upload`, `maintenance-image-item`, `maintenance-image-delete-<id>`, `maintenance-history-timeline`, `maintenance-history-item`
- ตรวจแล้ว: frontend type-check + lint ผ่าน; Vitest 140/140 ผ่านใน 22 ไฟล์ (รวม test ใหม่ของ create/complete forms, image panel และ history timeline)
- ยังไม่ได้ทดสอบ: Playwright e2e และอัปโหลด/ลบรูปกับ MySQL จริง; ดูสถานะ build/migration ใน [HANDOFF.md](HANDOFF.md)

## 25. ผลตรวจ M6 — Customers + Contracts + ราคาต่อแผ่น (2026-12-19)

- หน้า `/customers` (list/create/edit/delete ลูกค้า) และ `/contracts` (list/create/edit/delete สัญญา) gate ตาม `customer:manage`; ลบบล็อกเมื่อมีความสัมพันธ์กับครุภัณฑ์/สัญญา/สถานที่ (ข้อความ error ตามสัญญา [SPEC.md](SPEC.md) §6.1)
- หน้าสัญญา: เพิ่มคอลัมน์ "จำนวนเครื่องตามสัญญา" (`contractedQty`) และปุ่ม "ราคา" เปิด dialog ประวัติราคาต่อแผ่น (`ContractRatesDialog`) — เพิ่ม/แก้/ลบราคา BW/Color ต่อแผ่นพร้อมช่วงวันที่มีผล; gate `has(user,'customer:manage')`
- `data-testid` ใหม่ (สัญญาราคา): `contract-rates-button`, `contract-rates-dialog`, `contract-rate-form`, `contract-rate-form-submit`, `contract-rate-row`, `contract-rate-delete-button`
- component test ใหม่: `contract-table` (11), `contract-form` (4), `contract-rates-dialog` (6); รวมกับ `customer-table` (10), `customer-form` (4)
- ตรวจแล้ว: frontend type-check + lint ผ่าน; `npm run build` ผ่าน (13 app routes); Vitest **176/176** ผ่านใน 27 ไฟล์
- ยังไม่ได้ทดสอบ: Playwright e2e ของ `/customers` `/contracts` และการแก้/ลบราคากับ MySQL จริง; ดูสถานะ build/migration ใน [HANDOFF.md](HANDOFF.md)

## 26. ผลตรวจ Phase 2 — เลขหน้า (กรอกเอง + กราฟประวัติ) (2026-12-19)

- หน้ารายละเอียดครุภัณฑ์ `/assets/[id]`: แทนการ์ด "ประวัติจำนวนหน้า (ล่าสุด)" เดิมด้วยการ์ด **`PageCounterPanel`** — ตารางประวัติ (แสดงล่าสุดก่อน) + กราฟประวัติ + dialog ฟอร์มกรอก/แก้/ลบ
- ฟอร์มกรอกเลขหน้า (`pageCounterSchema` ใน [validators.ts](frontend/src/lib/validators.ts)): จำนวนหน้ารวม (บังคับ) + ขาวดำ/สี (ไม่บังคับ); ตรวจจำนวนเต็ม `0..MAX_PAGE_COUNTER` (10,000,000) และ `totalBw + totalColor = total`; ฝั่ง client กันค่าที่น้อยกว่าเลขล่าสุดต่อช่อง (ยกเว้นรายการย้อนหลัง)
- สิทธิ์ที่ UI: ปุ่ม "บันทึกเลขหน้า" แสดงเมื่อ `has(user,'maintenance:complete')`; ปุ่ม "แก้/ลบ" แสดงเฉพาะ `isAdmin(user)` (ตรงกับ backend `requireApiAdmin`); backend ยังเป็นผู้ตัดสินชั้นสุดท้ายเสมอ
- มุมมองย้อนหลัง: คำนวณจาก `recordedAt` < วันที่เริ่มวันนี้ (เวลา local); แสดงข้อความกำกับว่าต้องเป็น admin + เขียน audit (สัญญา [SPEC.md](SPEC.md) §6.2)
- กราฟประวัติ (`PageHistoryChart`): วาดเองด้วย SVG (ไม่มี chart lib) — เส้นขาวดำ (#2563eb) และสี (#f59e0b), แสดงเมื่อมี ≥ 2 รายการ, `role="img" aria-label="กราฟประวัติเลขหน้า"`; ข้อมูลจาก `GET /api/assets/[id]/page-history`
- `data-testid` ใหม่: `page-counter-panel`, `page-counter-add-button`, `page-history-chart`, `page-counter-row`, `page-counter-edit-button`, `page-counter-delete-button`, `page-counter-form`, `page-counter-form-submit`
- ไฟล์ใหม่: `components/assets/page-counter-panel.tsx`, `hooks/usePageCounters.ts` (`usePageHistory` + `createPageCounter`/`updatePageCounter`/`deletePageCounter`); แก้ `lib/validators.ts` และ `app/(app)/assets/[id]/page.tsx`
- component test ใหม่: `page-counter-panel.test.tsx` (9 tests) — ตาราง+กราฟ, empty state, กันค่าน้อยกว่าล่าสุด, submit สำเร็จ, bw+color ≠ total, เกิน MAX, edit/delete, ซ่อนปุ่มตามสิทธิ์
- ตรวจแล้ว: frontend type-check + lint ผ่าน; `npm run build` ผ่าน (13 app routes); Vitest **185/185** ผ่านใน 28 ไฟล์; backend type-check + Vitest **102/102** ผ่านใน 10 ไฟล์
- ยังไม่ได้ทดสอบ: Playwright e2e ของการกรอกเลขหน้าและกราฟ; การยิง HTTP จริงเข้ากับ MySQL (มีแต่ unit/mock); ดูสถานะ build/migration ใน [HANDOFF.md](HANDOFF.md)

## 27. ผลตรวจ Phase 3 — สต็อก + เคลม (2026-12-19)

- หน้าใหม่ 3 หน้า: `/parts` (รายการวัสดุ/อะไหล่ + ฟอร์มเพิ่ม/แก้), `/stock` (ยอดคงเหลือ, ฟอร์มรับเข้า/โอน/ปรับยอด, สมุดเคลื่อนไหว), `/claims` (รายการเคลม + ฟอร์มส่งเคลม/รับของ)
- **แบนเนอร์ของใกล้หมด** บน dashboard (`components/dashboard/low-stock-banner.tsx`) ใช้ `GET /api/stock/low` — แสดงเฉพาะเมื่อมี item และผู้ใช้มี `stock:view`; ลิงก์ไป `/stock`
- สิทธิ์ที่ UI: เมนูสต็อก (parts/stock/claims) แสดงเมื่อ `has(user,'stock:view')`; ปุ่มที่เปลี่ยนข้อมูล (รับเข้า/โอน/ปรับยอด/จัดการ parts/เคลม) gate ด้วย `has(user,'stock:manage')` — backend ยังเป็นผู้ตัดสินชั้นสุดท้าย
- `stock:view` เป็น **สิทธิ์พื้นฐานของช่าง** (ตรงกับ [SPEC.md](SPEC.md) §7) — เพิ่มใน `DEFAULT_TECHNICIAN_PERMISSIONS` ทั้งฝั่ง backend ([auth.ts](backend/src/lib/auth.ts)) และ frontend ([validators.ts](frontend/src/lib/validators.ts)); `stock:manage` อยู่ใน `GRANTABLE_PERMISSIONS` (มอบให้ผู้ดูแลคลังได้)
- ไฟล์ใหม่: `hooks/useStock.ts`; `components/parts/{part-form,part-table}.tsx`, `components/stock/{receive,transfer,adjust}-form.tsx`, `components/stock/{stock-balances,stock-movements}-table.tsx`, `components/claims/{claim-form,claim-table}.tsx`, `components/dashboard/low-stock-banner.tsx`; หน้า `app/(app)/{parts,stock,claims}/page.tsx`; `lib/nav.ts` เพิ่มเมนู 3 รายการ; `lib/types.ts` + `lib/validators.ts` เพิ่ม type/schema ของ Phase 3
- component test ใหม่ 8 ไฟล์: `part-table`, `part-form`, `stock-tables` (ยอดคงเหลือ + สมุดเคลื่อนไหว), `stock-forms` (รับเข้า/โอน/ปรับยอด), `claim-table`, `claim-form`, `low-stock-banner`, `stock-validators` — รวมเป็น **232 tests / 36 ไฟล์**
- ตรวจแล้ว: frontend type-check + lint ผ่าน; `npm run build` ผ่าน (16 app routes); Vitest **232/232** ผ่านใน 36 ไฟล์; backend type-check + Vitest **123/123** ผ่านใน 11 ไฟล์; `seed` + `seed:demo` รันซ้ำได้
- ยังไม่ได้ทดสอบ: Playwright e2e ของหน้าสต็อก/เคลม; การยิง HTTP จริงเข้ากับ MySQL (มีแต่ unit/mock) — โดยเฉพาะการรับเข้า/โอน/ปรับยอดพร้อมกัน (ยอดไม่ติดลบ) และ FIFO; ดูสถานะ build/migration ใน [HANDOFF.md](HANDOFF.md)

## 28. ผลตรวจ Phase 4 — ผูกใบงานกับสต็อก (2026-12-22)

- เพิ่มฟอร์มเบิก/คืนวัสดุบนหน้ารายละเอียดงานซ่อม `/maintenance/[id]` เชื่อมกับ API ใหม่ของ backend:
  - `POST /api/maintenance/[id]/stock-use` — เบิกสต็อกใช้ในงาน (`JOB_USE`); แสดงปุ่มเมื่องานอยู่สถานะ `OPEN`/`IN_PROGRESS` และผู้ใช้มี `stock:manage` หรือ (`maintenance:complete` และเป็นช่างผู้รับงาน)
  - `POST /api/maintenance/[id]/stock-return` — คืนสต็อกหลังจบงาน (`JOB_RETURN`); แสดงปุ่มเมื่องานอยู่สถานะ `COMPLETED` และผู้ใช้มีสิทธิ์เดียวกัน; ฟิลด์ `unitCost` บังคับเมื่อเลือกวัสดุประเภท CONSUMABLE
- เพิ่ม panel `StockMovementsPanel` แสดงสมุดเคลื่อนไหวสต็อก (`GET /api/stock/movements?maintenanceId=...`) ของงานนั้น — badge ประเภทการเคลื่อนไหว (JOB_USE / JOB_RETURN), วันที่, จำนวน (+/-), ยอดคงเหลือ, ผู้ดำเนินการ
- ไฟล์ใหม่: `components/ui/badge.tsx`, `components/maintenance/stock-use-form.tsx`, `components/maintenance/stock-return-form.tsx`, `components/maintenance/stock-movements-panel.tsx`; เพิ่ม `stockUseSchema`, `stockReturnSchema` ใน `lib/validators.ts`; เพิ่ม mutations `maintenanceStockUse`, `maintenanceStockReturn` ใน `hooks/useMaintenance.ts`; เพิ่ม `maintenanceId` filter ใน `hooks/useStock.ts`
- สิทธิ์ที่ UI: ปุ่ม "เบิกวัสดุ" gate ด้วย `has(user,'stock:manage') || (has(user,'maintenance:complete') && isAssignedTech)`; ปุ่ม "คืนวัสดุ" 同上แต่เฉพาะงานสถานะ `COMPLETED` — backend ยังเป็นผู้ตัดสินชั้นสุดท้ายเสมอ
- component test ใหม่: `maintenance-stock-forms.test.tsx` — 7 tests (validation ฟอร์มเบิก/คืน, submit ค่าที่ถูกต้อง PART/CONSUMABLE, empty state + แสดงรายการ movements)
- ตรวจแล้ว: frontend type-check + lint ผ่าน; `npm run build` ผ่าน (16 app routes); Vitest **239/239** ผ่านใน 37 ไฟล์
- ยังไม่ได้ทดสอบ: Playwright e2e ของการเบิก/คืนวัสดุบนหน้า `/maintenance/[id]`; การยิง HTTP จริงเข้ากับ MySQL (มีแต่ unit/mock)

## 29. ผลตรวจ Phase 5 — ยืม-คืนเครื่องยืม (2026-12-22)

- หน้าใหม่ `/loaner-loans` — ตารางรายการยืมเครื่องยืม (`LoanerLoanTable`) แสดงวันที่ยืม, ครุภัณฑ์, ช่างผู้ยืม, สถานะ badge (ยืมอยู่ / คืนแล้ว / เกินกำหนด), วันที่ครบกำหนดคืน, ผู้ดำเนินการ และปุ่มคืนเครื่องสำหรับรายการที่สถานะยืมอยู่
- ฟอร์มยืมเครื่องยืม (`LoanerLoanForm`) — เลือกครุภัณฑ์ที่ active + ช่างผู้ยืม (role TECHNICIAN) + วันที่ครบกำหนดคืน + หมายเหตุ; gate ด้วย `has(user,'loaner:manage')`
- ฟอร์มคืนเครื่องยืม (`LoanerReturnForm`) — หมายเหตุการคืน; ยืนยันการคืนผ่าน `POST /api/loaner-loans/[id]/return`
- ไฟล์ใหม่: `components/ui/badge.tsx`, `components/loaner/loaner-loan-table.tsx`, `components/loaner/loaner-loan-form.tsx`, `components/loaner/loaner-return-form.tsx`; หน้า `app/(app)/loaner-loans/page.tsx`; เพิ่ม `loanerLoanSchema`, `loanerReturnSchema` ใน `lib/validators.ts`; เพิ่ม type `LoanerLoan`, `LoanerStatus`, `LoanerStats` ใน `lib/types.ts`; hooks `useLoanerLoans`, `createLoanerLoan`, `returnLoanerLoan` ใน `hooks/useLoanerLoans.ts`; เพิ่มเมนู "ยืม-คืนเครื่องยืม" (permission `loaner:manage`) ใน `lib/nav.ts`
- สิทธิ์ที่ UI: เมนูและปุ่มยืมเครื่องยืมใหม่ gate ด้วย `has(user,'loaner:manage')`; ปุ่มคืนเครื่องแสดงเฉพาะรายการสถานะ `LOANED` — backend ยังเป็นผู้ตัดสินชั้นสุดท้ายเสมอ
- component test ใหม่: `loaner-loan-forms.test.tsx` — 5 tests (validation ฟอร์มยืม, submit ค่าที่ถูกต้อง, ฟอร์มคืน, empty state + แสดงรายการยืม + ปุ่มคืน)
- ตรวจแล้ว: frontend type-check + lint ผ่าน; `npm run build` ผ่าน (17 app routes รวม `/loaner-loans`); Vitest **244/244** ผ่านใน 38 ไฟล์
- ยังไม่ได้ทดสอบ: Playwright e2e ของหน้า `/loaner-loans`; การยิง HTTP จริงเข้ากับ MySQL (มีแต่ unit/mock)
