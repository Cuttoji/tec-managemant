'use server';

import type { RepairJob } from '@prisma/client';
import { after } from 'next/server';
import { z } from 'zod';

import { action } from '@/lib/action';
import { audit } from '@/lib/audit';
import { db, type Tx } from '@/lib/db';
import { UserError } from '@/lib/errors';
import { f } from '@/lib/fields';
import { deleteImage, photoIn, saveImage } from '@/lib/images';
import { sendPending } from '@/lib/line';
import { can, isAdmin, type Actor } from '@/lib/permissions';
import {
  canWorkOn, ENDED, openRepair, PAYMENT, QUOTE, takeStep, WAITING, WARRANTY, WORKING, type Status,
} from '@/lib/repairs';
import { ownPlaces, returnFromJob, takeForJob } from '@/lib/stock';
import { ITEM_KIND } from '@/lib/totals';

const keys = <T extends string>(labels: Record<T, string>) => z.enum(Object.keys(labels) as [T, ...T[]]);

const intake = {
  contactName: f.text(), contactPhone: f.optText(50), contactAddress: f.optText(1000),
  symptom: f.text(2000), request: f.optText(2000), accessories: f.optText(2000),
  warranty: keys(WARRANTY), quoteMode: keys(QUOTE), estimate: f.optMoney(), onSite: f.check,
};

export const createRepair = action('staff', z.object({ ...intake, assetId: f.id, dueDate: f.day, technicianId: f.optId, photo: z.unknown().optional() }), async ({ photo, ...input }, user) => {
  // Technicians take a job themselves or leave it open. Only an admin hands work to others.
  if (!isAdmin(user) && input.technicianId !== null && input.technicianId !== user.id) throw new UserError('เฉพาะผู้ดูแลมอบงานให้ช่างคนอื่นได้');
  const picture = photoIn(photo);
  const file = picture ? await saveImage(picture) : null;
  try {
    const { job } = await db.$transaction(async (tx) => {
      const asset = await tx.asset.findUnique({ where: { id: input.assetId }, select: { customerId: true } });
      const opened = await openRepair(tx, 'REPAIRING', { ...input, customerId: asset?.customerId, openedById: user.id });
      if (file) await tx.image.create({ data: { repairId: opened.job.id, file, userId: user.id } });
      return opened;
    });
    return `/repairs/${job.id}`;
  } catch (error) {
    if (file) await deleteImage(file);
    throw error;
  }
});

/** The job, when this user may still change it. */
async function editable(tx: Tx, user: Actor, id: number, statuses?: Status[]): Promise<RepairJob> {
  const job = await tx.repairJob.findUnique({ where: { id } });
  if (!job) throw new UserError('ไม่พบงานซ่อมนี้');
  if (ENDED.includes(job.status as Status)) throw new UserError('งานนี้จบแล้ว แก้ไขไม่ได้');
  if (!canWorkOn(user, job)) throw new UserError('งานนี้เป็นของช่างคนอื่น');
  if (statuses && !statuses.includes(job.status as Status)) throw new UserError('ทำได้เฉพาะตอนที่งานยังซ่อมอยู่');
  return job;
}

export const editRepair = action('staff', z.object({ id: f.id, ...intake, dueDate: f.day }), async ({ id, ...input }, user) => {
  await db.$transaction(async (tx) => {
    const before = await editable(tx, user, id);
    const after = await tx.repairJob.update({ where: { id }, data: input });
    await audit(tx, user.id, 'repair', id, 'แก้ไขงานซ่อม', before, after);
  });
});

const steps = z.discriminatedUnion('step', [
  z.object({ id: f.id, step: z.literal('accept'), dueDate: f.day, onSite: f.check }),
  z.object({ id: f.id, step: z.literal('refuse'), note: f.text(2000) }),
  z.object({ id: f.id, step: z.literal('wait'), to: z.enum(WAITING), note: f.optText(2000) }),
  z.object({ id: f.id, step: z.literal('resume'), note: f.optText(2000) }),
  z.object({ id: f.id, step: z.literal('submit'), result: f.text(2000), warrantyDays: f.optCount(0, 3650) }),
  z.object({ id: f.id, step: z.literal('cancel'), note: f.text(2000) }),
  z.object({ id: f.id, step: z.literal('approve'), note: f.optText(2000), payment: keys(PAYMENT).optional().transform((v) => v ?? null) }),
  z.object({ id: f.id, step: z.literal('reject'), note: f.text(2000) }),
  z.object({ id: f.id, step: z.literal('return'), returnedTo: f.text(), payment: keys(PAYMENT), note: f.optText(2000) }),
  z.object({ id: f.id, step: z.literal('reopen'), note: f.text(2000) }),
]);

export const moveRepair = action('staff', steps, async ({ id, ...step }, user) => {
  await db.$transaction((tx) => takeStep(tx, user, id, step));
  after(sendPending);
});

export const assignRepair = action('staff', z.object({ id: f.id, technicianId: f.optId }), async ({ id, technicianId }, user) => {
  await db.$transaction(async (tx) => {
    const before = await editable(tx, user, id);
    if (!isAdmin(user) && (before.technicianId !== null || technicianId !== user.id)) throw new UserError('เฉพาะผู้ดูแลมอบงานให้ช่างคนอื่นได้');
    const { count } = await tx.repairJob.updateMany({ where: { id, technicianId: before.technicianId }, data: { technicianId } });
    if (count === 0) throw new UserError('มีคนรับงานนี้ไปก่อนแล้ว');
    await audit(tx, user.id, 'repair', id, 'เปลี่ยนช่าง', { technicianId: before.technicianId }, { technicianId });
  });
  return technicianId === user.id ? 'รับงานแล้ว' : 'เปลี่ยนช่างแล้ว';
});

export const addNote = action('staff', z.object({ id: f.id, kind: z.enum(['CONTACT', 'NOTE']), note: f.text(2000) }), async ({ id, kind, note }, user) => {
  await db.$transaction(async (tx) => {
    await tx.repairEvent.create({ data: { repairId: id, kind, note, userId: user.id } });
    await audit(tx, user.id, 'repair', id, kind === 'CONTACT' ? 'บันทึกการติดต่อลูกค้า' : 'เพิ่มบันทึก');
  });
});

const items = f.json(z.array(z.object({
  kind: keys(ITEM_KIND), description: f.text(), qty: f.count(1, 9999), unitPrice: f.money(),
})).max(50, 'ไม่เกิน 50 รายการ'));

export const saveItems = action('staff', z.object({ id: f.id, vat: f.check, items }), async ({ id, vat, items }, user) => {
  await db.$transaction(async (tx) => {
    await editable(tx, user, id, isAdmin(user) ? undefined : WORKING);
    const before = await tx.repairItem.findMany({ where: { repairId: id }, select: { kind: true, description: true, qty: true, unitPrice: true } });
    await tx.repairItem.deleteMany({ where: { repairId: id } });
    await tx.repairItem.createMany({ data: items.map((item) => ({ ...item, repairId: id })) });
    await tx.repairJob.update({ where: { id }, data: { vat } });
    await audit(tx, user.id, 'repair', id, 'แก้ราคา', { items: before }, { items });
  });
});

const parts = z.object({ id: f.id, partId: f.id, locationId: f.id, qty: f.count(1, 9999) });

/** Technicians reach the central store and their own bag, not a colleague's. */
async function checkPlace(tx: Tx, user: Actor, locationId: number) {
  if (can(user, 'stock')) return;
  const place = await tx.stockLocation.count({ where: { id: locationId, ...ownPlaces(user.id) } });
  if (place === 0) throw new UserError('เบิกหรือคืนได้เฉพาะคลังกลางและของที่อยู่กับคุณ');
}

export const takePart = action('staff', parts, async ({ id, ...move }, user) => {
  await db.$transaction(async (tx) => {
    await editable(tx, user, id, WORKING);
    await checkPlace(tx, user, move.locationId);
    await takeForJob(tx, { ...move, repairId: id, userId: user.id });
    await audit(tx, user.id, 'repair', id, 'เบิกอะไหล่', null, move);
  });
  return 'เบิกแล้ว';
});

export const returnPart = action('staff', parts, async ({ id, ...move }, user) => {
  await db.$transaction(async (tx) => {
    const job = await tx.repairJob.findUniqueOrThrow({ where: { id } });
    if (!canWorkOn(user, job)) throw new UserError('งานนี้เป็นของช่างคนอื่น');
    await checkPlace(tx, user, move.locationId);
    await returnFromJob(tx, { ...move, repairId: id, userId: user.id });
    await audit(tx, user.id, 'repair', id, 'คืนอะไหล่', null, move);
  });
  return 'คืนเข้าคลังแล้ว';
});

export const addPhoto = action('staff', z.object({ id: f.id, photo: z.unknown().optional() }), async ({ id, photo }, user) => {
  const picture = photoIn(photo);
  if (!picture) throw new UserError('กรุณาเลือกรูป', { photo: 'กรุณาเลือกรูป' });
  const file = await saveImage(picture);
  try {
    await db.$transaction(async (tx) => {
      const job = await tx.repairJob.findUnique({ where: { id }, include: { _count: { select: { images: true } } } });
      if (!job) throw new UserError('ไม่พบงานซ่อมนี้');
      if (job._count.images >= 20) throw new UserError('งานนี้มีรูปครบ 20 รูปแล้ว ลบรูปที่ไม่ใช้ก่อน');
      await tx.image.create({ data: { repairId: id, file, userId: user.id } });
      await audit(tx, user.id, 'repair', id, 'เพิ่มรูป');
    });
  } catch (error) {
    await deleteImage(file);
    throw error;
  }
  return 'เพิ่มรูปแล้ว';
});

export const removePhoto = action('staff', z.object({ id: f.id }), async ({ id }, user) => {
  const image = await db.$transaction(async (tx) => {
    const found = await tx.image.findUniqueOrThrow({ where: { id } });
    if (!isAdmin(user) && found.userId !== user.id) throw new UserError('ลบได้เฉพาะรูปที่คุณเพิ่มเอง');
    await editable(tx, user, found.repairId);
    await tx.image.delete({ where: { id } });
    await audit(tx, user.id, 'repair', found.repairId, 'ลบรูป');
    return found;
  });
  await deleteImage(image.file);
  return 'ลบรูปแล้ว';
});
