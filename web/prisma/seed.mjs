/**
 * Creates the first admin on an empty database: SEED_EMAIL=... SEED_PASSWORD=... npm run seed
 * Not needed when the users come from the old system (scripts/import-old.mjs).
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const { SEED_EMAIL: email, SEED_PASSWORD: password } = process.env;
if (!email || !password || password.length < 10) {
  console.error('ใส่ SEED_EMAIL และ SEED_PASSWORD (อย่างน้อย 10 ตัว)');
  process.exit(1);
}
const db = new PrismaClient();
if ((await db.user.count()) > 0) console.log('มีผู้ใช้อยู่แล้ว ไม่ได้สร้างเพิ่ม');
else {
  await db.user.create({ data: { email, name: 'ผู้ดูแลระบบ', role: 'ADMIN', passwordHash: await bcrypt.hash(password, 10) } });
  console.log(`สร้างผู้ดูแล ${email} แล้ว`);
}
await db.$disconnect();
