# บันทึกการตัดสินใจ (DECISIONS)

รูปแบบ: วันที่ / เรื่อง / เลือกอะไร / เหตุผล / ผลกระทบ
เจ้าของไฟล์: Planner

---

## 2026-12-02 — ลบ UI เดิมเพื่อโฟกัสเฟส backend — **SUPERSEDED 2026-12-03**
- **เลือก**: ลบ UI ทั้งหมด เหลือเฉพาะ backend (Next.js Route Handlers) เพื่อโฟกัสความถูกต้อง/ความปลอดภัยของ API ก่อน
- **เหตุผล**: client ภายนอก (mobile / ระบบอื่น) มาเชื่อมก่อน; UI จะทำภายหลัง
- **ผลกระทบ**: ลบ 43 ไฟล์ UI; `middleware.ts` เปลี่ยนเป็นตอบ 401 JSON; `auth.ts` เอา `pages` ออก; `features/**` กลายเป็น dead code
- **แทนที่**: การตัดสินใจ 2026-11-05 ทั้งสองรายการ (สถานะ: SUPERSEDED)
- **สถานะ**: wording "Backend/API-only / ไม่สร้าง UI กลับ" **แก้แล้ว** — ดูรายการ 2026-12-03 ด้านล่าง (โปรเจกต์ไม่ใช่ API-only ถาวร แต่กำลังอยู่เฟส backend)

## 2026-12-03 — ปรับกรอบโปรเจกต์เป็น "เฟส backend" + เปลี่ยนชื่อโฟลเดอร์ `frontend/` → `backend/`
- **เลือก**: ระบุชัดว่า Tec Manage มี **เป้าหมายเป็นเว็บแอป full-stack web** (ไม่ใช่โปรเจกต์ API-only ถาวร) — ปัจจุบันอยู่ **เฟสพัฒนา backend**; frontend/UI จะทำในเฟสถัดไป (โฟลเดอร์ `frontend/` แยกใน repo นี้) และเปลี่ยนชื่อโฟลเดอร์เดิม `frontend/` → **`backend/`**
- **เหตุผล**: เนื้อหาทั้งหมดในโฟลเดอร์เดิมคือ backend/API ชื่อ `frontend/` ทำให้เข้าใจผิด และเอกสารเดิมเขียนเป็นข้อห้ามสร้าง UI ซึ่งไม่ตรงกับแผนจริง
- **ผลกระทบ**: แก้ `workspaces`/scripts ที่ root, `.gitignore`, CI (`working-directory`), `start-dev.ps1`, `package.json` (`techmanage-backend`) และเอกสารทุกฉบับ; type-check/test 39/39/build ผ่าน
- **แทนที่**: wording "API-only" ของรายการ 2026-12-02 ด้านบน

## 2026-12-04 — ระบุเป้าหมายโปรเจกต์ให้ชัด: เป็น "full-stack web"
- **เลือก**: ระบุชัดในเอกสารทุกฉบับว่าเป้าหมายของ Tec Manage คือ **เว็บแอป full-stack web** (Next.js) — ให้พนักงาน (ADMIN/ช่าง) ใช้ผ่าน UI และเปิด API ให้ระบบภายนอกเชื่อมได้; เฟสปัจจุบันคือ backend, frontend/UI เป็นเฟสถัดไป
- **เหตุผล**: เอกสารเดิมเน้น "backend/API" จนอ่านแล้วเข้าใจได้ว่าปลายทางเป็นแค่ API ทั้งที่แผนจริงคือเว็บแอปเต็มรูปแบบ
- **ผลกระทบ**: ปรับถ้อยคำใน SPEC.md (§1/§2/§13), HANDOFF.md (§1.1), README.md, AGENTS.md และ DECISIONS.md ให้ตรงกัน

## 2026-12-04 — เสริมความถูกต้องของ backend (pagination / id / FK / permission)
- **เลือก**:
  1) เพิ่ม helper กลาง `requireIntParam()` + `parsePagination()` ใน `lib/apiResponse.ts` แล้วใช้ใน route `[id]` ทั้งหมด (~17 ไฟล์) และ route list (assets / maintenance / import logs)
  2) map Prisma `P2003` (FK violation) → 400 `{error:"Related record not found"}` ใน `handle()`
  3) จำกัด `grantPermissionSchema.permission` เป็น `z.enum(GRANTABLE_PERMISSIONS)` โดยย้ายชุดที่ให้สิทธิ์ได้มาเป็นค่ากลางใน `lib/rbac.ts`
  4) ลบ dead code: `lib/errors.ts`, `lib/cache.ts` และ export ที่ไม่มีใครใช้ใน `lib/rbac.ts` (`roleHas`/`can`/`assertPermission`/`assertAdmin`)
- **เหตุผล**: `?page=abc` / `?limit=-5` เดิมได้ `NaN` → query พังเป็น 500; `Number(id)` กับ id ที่ไม่ใช่ตัวเลขทำให้ Prisma โยน error (500) แทนที่จะเป็น 404 (บาง route กลายเป็น 409 หลอก); `P2003` เดิมหลุดเป็น 500; `grantPermissionSchema` เดิมรับ permission อะไรก็ได้
- **ผลกระทบ**: เพิ่ม `tests/routes.test.ts` (route-level, mock `@/lib/db` + `@/lib/auth`) และ unit test ของ helper ใหม่ → test รวม **56/56**; type-check ✅ · lint ✅ · build ✅ (30 routes); ไม่เปลี่ยนสัญญา response ที่ผ่านอยู่ (เพิ่มเฉพาะกรณี P2003 → 400)
- **อัปเดตแทน**: SPEC §6.1 (เพิ่มแถว P2003) และ §4.2 (ตัด `errors.ts`/`cache.ts` ออกจากรายการไฟล์)

## 2026-12-02 — ฐานข้อมูลคือ MySQL (แก้เอกสารเดิมที่ผิด)
- **เลือก**: MySQL, Prisma `provider = "mysql"`, พอร์ต dev `3307`
- **เหตุผล**: ตรงกับ `prisma/schema.prisma` และ README ปัจจุบัน (ยืนยันด้วยการรันจริง)
- **ผลกระทบ**: `HANDOFF.md` เดิมที่เขียน Postgres/`express-app` ล้าสมัย ต้องแก้; CI ถูกเปลี่ยนเป็น `mysql:8` แล้ว

## 2026-12-02 — `trustHost: true` ใน Auth.js
- **เลือก**: ตั้ง `trustHost: true` ใน `backend/src/lib/auth.ts`
- **เหตุผล**: โหมด production หลัง reverse proxy ทำให้ Auth.js โยน `UntrustedHost` แล้ว mask เป็นข้อความ "There was a problem with the server configuration" (500)
- **ผลกระทบ**: แก้ปัญหาล็อกอินไม่ได้ในโหมด production (ยืนยันแล้วด้วย `next start`)

## 2026-12-02 — ตัดเรื่อง deployment/Vercel ออกชั่วคราว
- **เลือก**: ยังไม่สรุปเป้าหมาย deploy — โฟกัส local ก่อน
- **ผลกระทบ**: SPEC รอบนี้ไม่รวมงาน deploy/env ของแพลตฟอร์มใด ๆ

## 2026-12-02 — เลือก test runner = Vitest (✅ ยืนยันและติดตั้งแล้ว)
- **เลือก**: Vitest (สำหรับ test ของ API)
- **เหตุผล**: `backend/` ไม่มี test infra เดิม; Express/Jest ไม่อยู่ใน repo แล้ว; Vitest รองรับ TS + path alias `@/` ได้ทันที
- **ผลกระทบ**: ติดตั้ง `vitest` เป็น devDependency, เพิ่ม script `npm test` (= `vitest run`) และ `vitest.config.mts`; test ตอนนั้น 22/22 ผ่าน (**ปัจจุบัน 56/56**)

## 2026-12-02 — `register` บังคับเป็น TECHNICIAN เสมอ
- **เลือก**: ตัดฟิลด์ `role` ออกจาก `registerSchema`; endpoint บังคับ `role: 'TECHNICIAN'` ทุกครั้ง
- **เหตุผล**: ปิดช่องยกระดับสิทธิ์ (ใครก็สมัครเป็น ADMIN ได้) — ช่องโหว่ระดับสูง
- **ผลกระทบ**: ผู้ที่ต้องการ ADMIN ต้องให้ admin สร้างผ่าน `POST /api/users`

## 2026-12-02 — คงการยืนยันตัวตนด้วย cookie session (ยังไม่ทำ API token) — **SUPERSEDED 2026-12-03**
- **เลือก**: client ภายนอกใช้ cookie session ของ NextAuth ต่อไป รอบนี้ยังไม่เพิ่ม bearer token / API key
- **เหตุผล**: ลดความเสี่ยงและขอบเขตงาน; mobile จะทำ later-phase
- **ผลกระทบ**: machine-to-machine ที่ไม่มี cookie จะยังเรียก endpoint ที่ต้อง auth ไม่ได้ (เป็นที่รู้ ดู SPEC §11 ข้อ 1)
- **สถานะ**: แทนที่ด้วยรายการ 2026-12-03 ด้านล่าง

## 2026-12-03 — เพิ่ม API token สำหรับ machine-to-machine
- **เลือก**: เพิ่มโมเดล `ApiToken` (เก็บเฉพาะ SHA-256 hash + prefix สั้น ๆ) และ endpoints ของ admin `GET/POST /api/tokens`, `DELETE /api/tokens/[id]` (revoke = `isActive=false`); `requireApiAuth` รับ `Authorization: Bearer <token>` ก่อน fallback ไป cookie session; `proxy.ts` ปล่อย request ที่มี Bearer ผ่านให้ route ตรวจเอง
- **เหตุผล**: ให้ client นอกเบราว์เซอร์ (mobile / ระบบอื่น) เชื่อมได้โดยไม่ต้องมี cookie — ปิด open question SPEC §11.1
- **ผลกระทบ**: token สืบทอด role/permission ของ user เจ้าของ (ไม่ทำ scope แยก); plaintext คืน **ครั้งเดียว** ตอนสร้าง; ต้อง apply migration `20261203000000_add_api_token`
- **แทนที่**: การตัดสินใจ 2026-12-02 (cookie session อย่างเดียว) — SUPERSEDED

## 2026-12-03 — malformed JSON body คืน 400 (ไม่ใช่ 500)
- **เลือก**: เพิ่ม branch `SyntaxError` → 400 (`Invalid JSON body`) ใน `handle()` (`backend/src/lib/apiResponse.ts`)
- **เหตุผล**: `await req.json()` กับ body ที่ผิดรูปแบบโยน `SyntaxError` ซึ่งเดิมถูกจับเป็น 500 — ที่ถูกต้องคือ error ฝั่ง client (400)
- **ผลกระทบ**: แก้ที่จุดเดียวครอบทุก route; เพิ่ม `tests/apiResponse.test.ts` (3 tests) — รวม test 39/39

## 2026-12-03 — อัป React 18 → 19
- **เลือก**: อัป `react`/`react-dom` เป็น `^19.0.0` (ติดตั้งจริง 19.3.1) + `@types/react*` `^19`
- **เหตุผล**: Next 16 deprecate React 18 (Next 17 จะบังคับ) และ build เตือนทุกครั้ง; รอบนี้ยังไม่มี UI/React จริง (frontend ยังไม่เริ่ม) จึงไม่ได้ render React จริง ความเสี่ยงต่ำ
- **ผลกระทบ**: type-check/test 39/39/build (30 routes)/lint ผ่าน; คำเตือน deprecation ใน build หายไป


## 2026-12-02 — ผูก permission กับ endpoint ที่เปลี่ยนข้อมูลให้ตรง RBAC (§12.4/§12.5)
- **เลือก**: เปลี่ยน `requireApiAdmin` → `requireApiPermission` ที่ approve/reject/retire asset, map-image, bradmin import; และ `requireApiAuth` → `requireApiPermission` ที่ complete/components(POST)/claim
- **เหตุผล**: ให้ตรงกับ SPEC §7 (TECHNICIAN มีเฉพาะ maintenance:*)
- **ผลกระทบ**: ADMIN ผ่านอัตโนมัติที่ `requireApiPermission`; พฤติกรรมผู้ใช้ทั่วไปไม่เปลี่ยน

## 2026-12-02 — แบ่งเจ้าของไฟล์ฝั่ง backend
- **เลือก**: Backend-Auth (`api/auth`, `middleware.ts`, `lib/auth.ts`, `lib/apiAuth.ts`), Backend-Core (api อื่น + lib/schemas,rbac,...), Backend-Data (`prisma/**`, `lib/db.ts`), QA (`tests/**`)
- **เหตุผล**: ลดการแก้ทับกันเมื่อ agent ทำงานพร้อมกัน
- **ผลกระทบ**: รายละเอียดเต็มอยู่ใน `SPEC.md` §4

---

## ประวัติเดิม (ถูกแทนที่แล้ว — เก็บไว้เป็นบันทึก)

### 2026-11-05 — เทคโนโลยี frontend — **SUPERSEDED**
- เลือก: HTML/CSS/JavaScript ล้วน ไม่ใช้ library
- เหตุผลเดิม: ไม่ต้อง build เปิดไฟล์ใช้ได้ทันที
- สถานะ: **ไม่จริงแล้ว** — โปรเจกต์จริงคือ Next.js + Prisma + MySQL และรอบนี้อยู่เฟส backend (frontend/UI จะทำเฟสถัดไป)

### 2026-11-05 — แบ่งไฟล์ตามเจ้าของ — **SUPERSEDED**
- เลือก: styles.css / index.html + app.js / content.js
- สถานะ: **ไม่จริงแล้ว** — รอบนี้ยังไม่มี UI จึงไม่มีไฟล์ดังกล่าว ดูการแบ่งใหม่ 2026-12-02 (frontend จะทำเฟสถัดไป)
