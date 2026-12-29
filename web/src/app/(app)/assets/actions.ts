'use server';

import { z } from 'zod';

import { action, failure, type Result } from '@/lib/action';
import { ASSET_TYPES, type AssetType } from '@/lib/assets';
import { audit } from '@/lib/audit';
import { getUser } from '@/lib/auth';
import { decode, parseBradmin, previewImport, runImport } from '@/lib/bradmin';
import { newCode } from '@/lib/codes';
import { DAY, THAI_OFFSET, thaiDay, today } from '@/lib/dates';
import { db, type Tx } from '@/lib/db';
import { UserError } from '@/lib/errors';
import { f } from '@/lib/fields';
import { can, isAdmin } from '@/lib/permissions';
import { jobNo } from '@/lib/repairs';

const types = Object.keys(ASSET_TYPES) as [AssetType, ...AssetType[]];
const assetFields = {
  type: z.enum(types), serial: f.text(), tag: f.optText(), brand: f.optText(), model: f.optText(), spec: f.optText(2000),
  purchaseDate: f.optDay, customerId: f.optId, locationId: f.optId, contractId: f.optId,
};

/** Customer, contract and place must belong together. A contract decides the customer. */
async function checkOwner<T extends { customerId: number | null; locationId: number | null; contractId: number | null }>(tx: Tx, input: T): Promise<T> {
  const contract = input.contractId ? await tx.contract.findUniqueOrThrow({ where: { id: input.contractId } }) : null;
  const customerId = contract?.customerId ?? input.customerId;
  const location = input.locationId ? await tx.location.findUniqueOrThrow({ where: { id: input.locationId } }) : null;
  if (location?.customerId && location.customerId !== customerId) {
    const message = 'สถานที่นี้เป็นของลูกค้าคนอื่น';
    throw new UserError(message, { locationId: message });
  }
  return { ...input, customerId };
}

/** Any staff member can add a machine. It waits for an admin's check but can be repaired at once. */
export const createAsset = action('staff', z.object({ ...assetFields, then: f.optText() }), async ({ then, ...input }, user) => {
  const trusted = can(user, 'assets');
  if (!trusted) input.contractId = null;
  const asset = await db.$transaction(async (tx) => {
    const data = { ...(await checkOwner(tx, input)), status: trusted ? 'ACTIVE' : 'PENDING' };
    const created = await tx.asset.create({ data: { ...data, publicCode: newCode(), addedById: user.id } });
    await audit(tx, user.id, 'asset', created.id, 'เพิ่มครุภัณฑ์', null, data);
    return created;
  });
  return then === 'repair' ? `/repairs/new?asset=${asset.id}` : `/assets/${asset.id}`;
});

export const updateAsset = action('assets', z.object({ id: f.id, ...assetFields }), async ({ id, ...input }, user) => {
  await db.$transaction(async (tx) => {
    const before = await tx.asset.findUniqueOrThrow({ where: { id } });
    const after = await tx.asset.update({ where: { id }, data: await checkOwner(tx, input) });
    await audit(tx, user.id, 'asset', id, 'แก้ไขครุภัณฑ์', before, after);
  });
});

const statusInput = z.object({ id: f.id, status: z.enum(['ACTIVE', 'REJECTED', 'RETIRED']) });

export const setAssetStatus = action('assets', statusInput, async ({ id, status }, user) => {
  await db.$transaction(async (tx) => {
    const before = await tx.asset.findUniqueOrThrow({ where: { id } });
    if ((status === 'REJECTED' || before.status === 'PENDING' || before.status === 'REJECTED') && !isAdmin(user)) {
      throw new UserError('เฉพาะผู้ดูแลตรวจครุภัณฑ์ใหม่ได้');
    }
    const open = await tx.repairJob.findUnique({ where: { openFor: id } });
    if (status !== 'ACTIVE' && open) throw new UserError(`ยังมีงานซ่อม ${jobNo(open.id)} ที่ยังไม่จบ`);
    await tx.asset.update({ where: { id }, data: { status, retiredAt: status === 'RETIRED' ? new Date() : null } });
    await audit(tx, user.id, 'asset', id, 'เปลี่ยนสถานะครุภัณฑ์', { status: before.status }, { status });
  });
});

/** An import can leave hundreds of machines to check, so an admin accepts them a page at a time. */
export const acceptAssets = action('admin', z.object({ ids: f.json(z.array(f.id).min(1, 'ยังไม่ได้เลือกเครื่อง').max(500)) }), async ({ ids }, user) => {
  const count = await db.$transaction(async (tx) => {
    const result = await tx.asset.updateMany({ where: { id: { in: ids }, status: 'PENDING' }, data: { status: 'ACTIVE' } });
    await audit(tx, user.id, 'asset', null, `ตรวจรับครุภัณฑ์ใหม่ ${result.count} เครื่อง`, null, { assetIds: ids });
    return result.count;
  });
  return `รับเข้าทะเบียนแล้ว ${count} เครื่อง`;
});

/** For a label that was lost or copied: the old QR stops working. */
export const renewCode = action('assets', z.object({ id: f.id }), async ({ id }, user) => {
  await db.$transaction(async (tx) => {
    await tx.asset.update({ where: { id }, data: { publicCode: newCode() } });
    await audit(tx, user.id, 'asset', id, 'ออกรหัส QR ใหม่');
  });
  return 'ออกรหัสใหม่แล้ว พิมพ์ฉลากใหม่ติดที่เครื่อง';
});

export type ImportResult = Result & { rows?: Awaited<ReturnType<typeof previewImport>> };

/** Reads the file and shows what it would do, or stores it when `confirm` is set. */
export async function importBradmin(form: FormData): Promise<ImportResult> {
  try {
    const user = await getUser();
    if (!user || !isAdmin(user)) throw new UserError('เฉพาะผู้ดูแลนำเข้าไฟล์ได้');
    const file = form.get('file');
    if (!(file instanceof File) || file.size === 0) throw new UserError('กรุณาเลือกไฟล์');
    if (file.size > 5 * 1024 * 1024) throw new UserError('ไฟล์ใหญ่เกิน 5 MB');
    const day = f.day.parse(form.get('readOn'));
    if (day > today()) throw new UserError('วันที่อ่านเลขต้องไม่เป็นอนาคต');
    const devices = parseBradmin(decode(new Uint8Array(await file.arrayBuffer())));
    if (form.get('confirm') !== 'true') return { rows: await previewImport(devices) };

    // Today's file is stamped now, an older one at the end of its day in Thailand.
    const readAt = form.get('readOn') === thaiDay() ? new Date() : new Date(day.getTime() + DAY - THAI_OFFSET - 1000);
    const { matched, created } = await db.$transaction(async (tx) => {
      const result = await runImport(tx, devices, file.name, readAt, user.id);
      await audit(tx, user.id, 'meter', null, `นำเข้า BRAdmin ${file.name}`.slice(0, 191), null, result);
      return result;
    }, { timeout: 60_000 });
    return { message: `นำเข้าแล้ว พบในทะเบียน ${matched} เครื่อง เพิ่มใหม่ ${created} เครื่อง` };
  } catch (error) {
    return failure(error);
  }
}
