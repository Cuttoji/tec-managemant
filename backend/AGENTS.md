# กติกากลางของทีม agent — Tec Manage (เฟส backend)

ทุก agent ต้องอ่านไฟล์นี้ก่อนเริ่มงานทุกครั้ง

> เอกสารที่เกี่ยวข้อง: **SPEC.md** (root), **DECISIONS.md** (backend/), **HANDOFF.md** (root)

## ขอบเขตโปรเจกต์
- Tec Manage มี**เป้าหมายเป็นเว็บแอป full-stack web** (Next.js) — ให้พนักงาน (ADMIN/ช่าง) ใช้ผ่าน UI และเปิด API ให้ระบบภายนอกเชื่อมได้; **ปัจจุบันอยู่เฟสพัฒนา backend** (Next.js Route Handlers) รอบนี้ยังไม่มี UI
- โค้ด backend อยู่ใต้ `backend/` (เปลี่ยนชื่อจาก `frontend/` เมื่อ 2026-12-03)
- **frontend/UI จะทำในเฟสถัดไป** (สร้างโฟลเดอร์ `frontend/` แยกที่ root ของ repo นี้) — ไม่ใช่ข้อห้ามสร้าง UI ถาวร; งานรอบนี้โฟกัสเฉพาะ backend
- รายละเอียดงานและสัญญา: อ่านจาก **SPEC.md** เท่านั้น

## ลำดับการทำงาน
1. Planner เขียน/อัปเดต SPEC.md และ DECISIONS.md
2. Backend-Auth, Backend-Core, Backend-Data ทำพร้อมกันได้ (คนละไฟล์)
3. QA Reviewer เขียน test เมื่อสัญญา API นิ่งแล้ว
4. Planner อัปเดต SPEC/DECISIONS ตามผลจริง

## กฎความเป็นเจ้าของไฟล์
- แก้เฉพาะไฟล์ที่ตัวเองเป็นเจ้าของตาม SPEC.md §4
- ถ้าต้องให้ agent อื่นแก้ ให้ระบุใน report ห้ามแก้เอง
- ถ้าสองตัวต้องแก้ไฟล์เดียวกัน ให้หยุดและรายงานให้ Planner ตัดสิน

## กฎความปลอดภัย
- ห้ามอ่านค่า หรือพิมพ์ค่าในไฟล์ `.env` ลงแชต รายงาน หรือ log
- ห้ามแก้ `.env` — ใช้ `.env.example` สำหรับตัวแปรใหม่
- ห้าม hardcode secret/token/รหัสผ่านในโค้ด
- ห้ามลบไฟล์หรือโฟลเดอร์ ถ้าไม่ได้รับคำสั่งชัดเจนจากผู้ใช้
- ห้ามติดตั้งแพ็กเกจใหม่โดยไม่บอกเหตุผลใน report
- endpoint ที่ "เปลี่ยนข้อมูล" ต้องเช็ก auth + permission และเขียน audit log

## ข้อกำหนดโค้ด
- ใช้ TypeScript + zod validation ที่ขอบเขตของ API (`lib/schemas.ts`)
- ใช้ helper กลางเท่านั้น: `handle()/ok()/err()` และ `requireApiAuth/requireApiAdmin/requireApiPermission`
- response/status ต้องตรงสัญญาใน SPEC.md §6
- อย่าเพิ่ม dependency โดยไม่ระบุเหตุผลใน report

## Definition of Done (API)
งานถือว่าเสร็จเมื่อ:
- [ ] `npm run type-check` ผ่าน
- [ ] `npm run build` ผ่าน
- [ ] test ของ endpoint ที่แตะ ผ่าน
- [ ] response/status code ตรง SPEC.md §6
- [ ] permission ตรง RBAC matrix SPEC.md §7
- [ ] ใน report ระบุชัดว่าอะไรทดสอบแล้ว และอะไรยังไม่ได้ทดสอบ

## รูปแบบ report
ไม่เกิน 5-6 บรรทัด: ทำอะไรไป / ทดสอบอะไร / ต้องให้ใครทำต่อ
ห้ามอ้างว่าทดสอบแล้วถ้าไม่ได้ทำจริง

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
