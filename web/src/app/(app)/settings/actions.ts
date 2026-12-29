'use server';

import bcrypt from 'bcryptjs';
import { z } from 'zod';

import { action } from '@/lib/action';
import { audit } from '@/lib/audit';
import { db } from '@/lib/db';
import { UserError } from '@/lib/errors';
import { f } from '@/lib/fields';
import { lineReady, sendPending } from '@/lib/line';
import { notify } from '@/lib/notifications';

const password = z.string().min(10, 'อย่างน้อย 10 ตัวอักษร').max(72, 'ไม่เกิน 72 ตัวอักษร');
const userFields = {
  name: f.text(100), email: f.email, role: z.enum(['ADMIN', 'TECHNICIAN']),
  canEditAssets: f.check, canManageLocations: f.check, canManageStock: f.check,
};

export const createUser = action('admin', z.object({ ...userFields, password }), async ({ password, ...input }, me) => {
  const passwordHash = await bcrypt.hash(password, 10);
  await db.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { ...input, passwordHash } });
    await audit(tx, me.id, 'user', user.id, 'เพิ่มผู้ใช้', null, input);
  });
  return `เพิ่ม ${input.name} แล้ว`;
});

export const updateUser = action('admin', z.object({ id: f.id, ...userFields, isActive: f.check }), async ({ id, ...input }, me) => {
  // Someone must always be left who can open this page.
  if (id === me.id && (!input.isActive || input.role !== 'ADMIN')) throw new UserError('ปิดบัญชีหรือลดสิทธิ์ของตัวเองไม่ได้');
  await db.$transaction(async (tx) => {
    const before = await tx.user.findUniqueOrThrow({ where: { id } });
    const after = await tx.user.update({
      where: { id }, data: { ...input, ...(before.isActive && !input.isActive ? { sessionVersion: { increment: 1 } } : {}) },
    });
    await audit(tx, me.id, 'user', id, 'แก้ไขผู้ใช้', before, after);
  });
});

export const resetPassword = action('admin', z.object({ id: f.id, password }), async ({ id, password }, me) => {
  const passwordHash = await bcrypt.hash(password, 10);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { passwordHash, sessionVersion: { increment: 1 } } });
    await audit(tx, me.id, 'user', id, 'ตั้งรหัสผ่านใหม่');
  });
  return 'ตั้งรหัสผ่านใหม่แล้ว ผู้ใช้ต้องเข้าสู่ระบบอีกครั้ง';
});

const groupId = z.string().max(191);

export const setLineGroup = action('admin', z.object({ id: groupId, isActive: f.check }), async ({ id, isActive }, me) => {
  await db.$transaction(async (tx) => {
    await tx.lineGroup.update({ where: { id }, data: { isActive } });
    await audit(tx, me.id, 'line', null, isActive ? 'เปิดแจ้งเตือนกลุ่ม LINE' : 'ปิดแจ้งเตือนกลุ่ม LINE');
  });
  return isActive ? 'กลุ่มนี้จะได้รับแจ้งเตือน' : 'ปิดแจ้งเตือนกลุ่มนี้แล้ว';
});

export const testLine = action('admin', z.object({}), async (_, me) => {
  if (!lineReady()) throw new UserError('ยังไม่ได้ใส่ LINE_CHANNEL_TOKEN และ LINE_CHANNEL_SECRET');
  if ((await db.lineGroup.count({ where: { isActive: true } })) === 0) throw new UserError('ยังไม่มีกลุ่มที่เปิดรับแจ้งเตือน');
  const key = `test:${Date.now()}`;
  await notify(db, key, `ทดสอบการแจ้งเตือน โดย ${me.name}`, '/');
  await sendPending();
  const sent = await db.notification.findUnique({ where: { key } });
  if (!sent?.sentAt) throw new UserError(`ส่งไม่สำเร็จ ${sent?.lastError ?? ''}`);
  return 'ส่งข้อความทดสอบแล้ว ดูในกลุ่ม LINE';
});
