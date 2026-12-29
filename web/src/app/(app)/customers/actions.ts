'use server';

import { z } from 'zod';

import { action } from '@/lib/action';
import { audit } from '@/lib/audit';
import { db } from '@/lib/db';
import { UserError } from '@/lib/errors';
import { f } from '@/lib/fields';
import { addRateTo } from '@/lib/rates';

const customerFields = {
  name: f.text(), contactName: f.optText(), phone: f.optText(50), email: f.optText(), address: f.optText(1000), notes: f.optText(2000),
};

export const createCustomer = action('admin', z.object(customerFields), async (input, user) => {
  const customer = await db.$transaction(async (tx) => {
    const created = await tx.customer.create({ data: input });
    await audit(tx, user.id, 'customer', created.id, 'เพิ่มลูกค้า', null, input);
    return created;
  });
  return `/customers/${customer.id}`;
});

export const updateCustomer = action('admin', z.object({ id: f.id, ...customerFields, isActive: f.check }), async ({ id, ...input }, user) => {
  await db.$transaction(async (tx) => {
    const before = await tx.customer.findUniqueOrThrow({ where: { id } });
    const after = await tx.customer.update({ where: { id }, data: input });
    await audit(tx, user.id, 'customer', id, 'แก้ไขลูกค้า', before, after);
  });
});

/** Adds a place, or changes it when an id is given. */
export const saveLocation = action('locations', z.object({ id: f.optId, name: f.text(), customerId: f.optId }), async ({ id, ...input }, user) => {
  await db.$transaction(async (tx) => {
    const before = id ? await tx.location.findUniqueOrThrow({ where: { id } }) : null;
    if (before && input.customerId && input.customerId !== before.customerId) {
      const others = await tx.asset.count({ where: { locationId: before.id, customerId: { not: input.customerId } } });
      if (others > 0) throw new UserError(`มีเครื่องของลูกค้าอื่นอยู่ที่นี่ ${others} เครื่อง ย้ายเครื่องก่อน`);
    }
    const after = before
      ? await tx.location.update({ where: { id: before.id }, data: input })
      : await tx.location.create({ data: input });
    await audit(tx, user.id, 'customer', after.customerId, before ? 'แก้ไขสถานที่' : 'เพิ่มสถานที่', before, after);
  });
});

export const deleteLocation = action('locations', z.object({ id: f.id }), async ({ id }, user) => {
  await db.$transaction(async (tx) => {
    const machines = await tx.asset.count({ where: { locationId: id } });
    if (machines > 0) throw new UserError(`ลบไม่ได้ ยังมีเครื่องอยู่ที่นี่ ${machines} เครื่อง`);
    const before = await tx.location.delete({ where: { id } });
    await audit(tx, user.id, 'customer', before.customerId, 'ลบสถานที่', before);
  });
  return 'ลบสถานที่แล้ว';
});

const contractFields = z.object({ id: f.optId, customerId: f.id, name: f.text(), startDate: f.day, endDate: f.optDay, notes: f.optText(2000) })
  .refine((c) => !c.endDate || c.endDate >= c.startDate, { path: ['endDate'], message: 'วันสิ้นสุดต้องไม่ก่อนวันเริ่ม' });

export const saveContract = action('admin', contractFields, async ({ id, customerId, ...input }, user) => {
  await db.$transaction(async (tx) => {
    const before = id ? await tx.contract.findUniqueOrThrow({ where: { id } }) : null;
    const after = before
      ? await tx.contract.update({ where: { id: before.id }, data: input })
      : await tx.contract.create({ data: { ...input, customerId } });
    await audit(tx, user.id, 'contract', after.id, before ? 'แก้ไขสัญญา' : 'เพิ่มสัญญา', before, after);
  });
});

export const deleteContract = action('admin', z.object({ id: f.id }), async ({ id }, user) => {
  await db.$transaction(async (tx) => {
    const machines = await tx.asset.count({ where: { contractId: id } });
    if (machines > 0) throw new UserError(`ลบไม่ได้ ยังมีเครื่องในสัญญานี้ ${machines} เครื่อง`);
    const before = await tx.contract.delete({ where: { id } });
    await audit(tx, user.id, 'contract', id, 'ลบสัญญา', before);
  });
  return 'ลบสัญญาแล้ว';
});

const rateFields = z.object({
  contractId: f.id, priceBw: f.money(4), priceColor: f.money(4), monthlyRent: f.money(), startDate: f.day, endDate: f.optDay,
}).refine((r) => !r.endDate || r.endDate >= r.startDate, { path: ['endDate'], message: 'วันสิ้นสุดต้องไม่ก่อนวันเริ่ม' });

export const addRate = action('admin', rateFields, async (input, user) => {
  await db.$transaction(async (tx) => {
    await addRateTo(tx, input);
    await audit(tx, user.id, 'contract', input.contractId, 'ตั้งราคา', null, input);
  });
});

export const deleteRate = action('admin', z.object({ id: f.id }), async ({ id }, user) => {
  await db.$transaction(async (tx) => {
    const before = await tx.contractRate.delete({ where: { id } });
    await audit(tx, user.id, 'contract', before.contractId, 'ลบราคา', before);
  });
  return 'ลบราคาแล้ว';
});

/** Puts the ticked machines into a contract. Machines that already have one are left alone. */
export const addMachines = action('admin', z.object({ contractId: f.id, ids: f.json(z.array(z.number().int().positive()).max(500)) }), async ({ contractId, ids }, user) => {
  if (ids.length === 0) throw new UserError('ยังไม่ได้เลือกเครื่อง');
  const count = await db.$transaction(async (tx) => {
    const contract = await tx.contract.findUniqueOrThrow({ where: { id: contractId } });
    const result = await tx.asset.updateMany({
      where: { id: { in: ids }, contractId: null, OR: [{ customerId: null }, { customerId: contract.customerId }] },
      data: { contractId, customerId: contract.customerId },
    });
    await audit(tx, user.id, 'contract', contractId, `เพิ่มเครื่องเข้าสัญญา ${result.count} เครื่อง`, null, { assetIds: ids });
    return result.count;
  });
  return `เพิ่มเข้าสัญญาแล้ว ${count} เครื่อง`;
});

export const removeMachine = action('admin', z.object({ id: f.id }), async ({ id }, user) => {
  await db.$transaction(async (tx) => {
    const before = await tx.asset.findUniqueOrThrow({ where: { id } });
    await tx.asset.update({ where: { id }, data: { contractId: null } });
    await audit(tx, user.id, 'asset', id, 'นำเครื่องออกจากสัญญา', { contractId: before.contractId }, { contractId: null });
  });
  return 'นำเครื่องออกจากสัญญาแล้ว';
});
