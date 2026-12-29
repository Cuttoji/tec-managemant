'use server';

import { z } from 'zod';

import { action } from '@/lib/action';
import { audit } from '@/lib/audit';
import { today } from '@/lib/dates';
import { db } from '@/lib/db';
import { UserError } from '@/lib/errors';
import { f } from '@/lib/fields';
import { adjustStock, centralStore, placeOf, receiveStock, transferStock } from '@/lib/stock';

const partFields = { code: f.text(50), name: f.text(), unit: f.text(30), minQty: f.optCount() };

export const createPart = action('stock', z.object({ ...partFields, kind: z.enum(['PART', 'CONSUMABLE']) }), async (input, user) => {
  await db.$transaction(async (tx) => {
    const part = await tx.part.create({ data: input });
    await audit(tx, user.id, 'stock', part.id, 'เพิ่มรายการอะไหล่', null, input);
  });
  return `เพิ่ม ${input.name} แล้ว`;
});

/** The kind stays: it decides whether the stock already held has cost lots. */
export const updatePart = action('stock', z.object({ id: f.id, ...partFields, isActive: f.check }), async ({ id, ...input }, user) => {
  await db.$transaction(async (tx) => {
    const before = await tx.part.findUniqueOrThrow({ where: { id }, include: { balances: true } });
    const left = before.balances.reduce((sum, b) => sum + b.qty, 0);
    if (!input.isActive && left > 0) throw new UserError(`ยังมีของเหลือ ${left} ${before.unit} ปรับยอดให้เป็น 0 ก่อนเลิกใช้`);
    const { balances: _, ...old } = before;
    await audit(tx, user.id, 'stock', id, 'แก้ไขรายการอะไหล่', old, await tx.part.update({ where: { id }, data: input }));
  });
});

const receipt = z.object({ partId: f.id, qty: f.count(1, 100_000), unitCost: f.optMoney(), note: f.optText(500) });

export const receive = action('stock', receipt, async (input, user) => {
  await db.$transaction(async (tx) => {
    const { id: locationId } = await centralStore(tx);
    await receiveStock(tx, { ...input, locationId, userId: user.id });
    await audit(tx, user.id, 'stock', input.partId, 'รับอะไหล่เข้า', null, input);
  });
  return 'รับเข้าคลังกลางแล้ว';
});

/** `toUserId` empty means the central store. */
const transferInput = z.object({ partId: f.id, locationId: f.id, toUserId: f.optId, qty: f.count(1, 100_000), note: f.optText(500) });

export const transfer = action('stock', transferInput, async ({ toUserId, ...input }, user) => {
  await db.$transaction(async (tx) => {
    const to = toUserId ? await placeOf(tx, toUserId) : await centralStore(tx);
    await transferStock(tx, { ...input, toLocationId: to.id, userId: user.id });
    await audit(tx, user.id, 'stock', input.partId, 'โอนอะไหล่', null, { ...input, to: to.name });
  });
  return 'โอนแล้ว';
});

/** Staff enter what they counted. `seen` is the balance they saw, so a move in between is not undone. */
const countInput = z.object({ partId: f.id, locationId: f.id, seen: f.count(), counted: f.count(), note: f.text(500) });

export const recount = action('stock', countInput, async ({ partId, locationId, seen, counted, note }, user) => {
  if (counted === seen) throw new UserError('จำนวนที่นับได้เท่ากับยอดในระบบอยู่แล้ว');
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT qty FROM StockBalance WHERE partId = ${partId} AND locationId = ${locationId} FOR UPDATE`;
    const balance = await tx.stockBalance.findUnique({ where: { partId_locationId: { partId, locationId } } });
    if ((balance?.qty ?? 0) !== seen) throw new UserError('ยอดเปลี่ยนไประหว่างที่นับ เปิดหน้านี้ใหม่แล้วนับอีกครั้ง');
    await adjustStock(tx, { partId, locationId, qty: counted - seen, note, userId: user.id });
    await audit(tx, user.id, 'stock', partId, 'ปรับยอดอะไหล่', { qty: seen }, { qty: counted, note });
  });
  return 'ปรับยอดแล้ว';
});

const claimInput = z.object({ number: f.text(100), supplier: f.text(), partId: f.id, qty: f.count(1, 100_000), sentDate: f.day, note: f.optText(500) });

export const createClaim = action('stock', claimInput, async (input, user) => {
  if (input.sentDate > today()) throw new UserError('วันที่ส่งต้องไม่เป็นอนาคต', { sentDate: 'วันที่ส่งต้องไม่เป็นอนาคต' });
  await db.$transaction(async (tx) => {
    const part = await tx.part.findUniqueOrThrow({ where: { id: input.partId } });
    if (part.kind !== 'PART') throw new UserError('ส่งเคลมได้เฉพาะอะไหล่ ไม่รวมวัสดุสิ้นเปลือง');
    const claim = await tx.claim.create({ data: { ...input, userId: user.id } });
    await audit(tx, user.id, 'claim', claim.id, 'ส่งเคลม', null, input);
  });
  return 'บันทึกการส่งเคลมแล้ว';
});

/** Received goods go to the central store. The result is final. */
export const closeClaim = action('stock', z.object({ id: f.id, status: z.enum(['RECEIVED', 'REJECTED']) }), async ({ id, status }, user) => {
  await db.$transaction(async (tx) => {
    const { count } = await tx.claim.updateMany({ where: { id, status: 'PENDING' }, data: { status, closedAt: new Date() } });
    if (count === 0) throw new UserError('ใบเคลมนี้ปิดไปแล้ว');
    const claim = await tx.claim.findUniqueOrThrow({ where: { id } });
    if (status === 'RECEIVED') {
      const { id: locationId } = await centralStore(tx);
      await receiveStock(tx, { partId: claim.partId, locationId, qty: claim.qty, userId: user.id, note: `เคลม ${claim.number}` }, 'CLAIM');
    }
    await audit(tx, user.id, 'claim', id, 'ปิดใบเคลม', { status: 'PENDING' }, { status });
  });
  return status === 'RECEIVED' ? 'รับของเคลมเข้าคลังกลางแล้ว' : 'ปิดใบเคลมแล้ว';
});
