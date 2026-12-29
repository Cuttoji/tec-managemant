'use server';

import { refresh } from 'next/cache';
import { headers } from 'next/headers';
import { after } from 'next/server';
import { z } from 'zod';

import { failure, type Result } from '@/lib/action';
import { IN_USE, machineName } from '@/lib/assets';
import { db } from '@/lib/db';
import { UserError } from '@/lib/errors';
import { f } from '@/lib/fields';
import { deleteImage, photoIn, saveImage } from '@/lib/images';
import { overLimit } from '@/lib/limit';
import { sendPending } from '@/lib/line';
import { notify } from '@/lib/notifications';
import { jobNo, openRepair } from '@/lib/repairs';
import { COMPANY } from '@/ui/company';

const input = z.object({
  code: z.string().regex(/^[\w-]{22}$/),
  contactName: f.text(100),
  contactPhone: f.text(30).refine((v) => v.replace(/\D/g, '').length >= 9, 'เบอร์โทรไม่ครบ'),
  symptom: f.text(1000),
  photo: z.unknown().optional(),
  website: z.string().optional(),
});

/** Anyone holding the label can call this, so every value is checked and the number of tries is limited. */
export async function requestRepair(form: FormData): Promise<Result> {
  let file: string | null = null;
  try {
    const { code, photo, website, ...contact } = input.parse(Object.fromEntries(form));
    // People never see this box. Programs that fill in every field do.
    if (website) return { message: 'แจ้งซ่อมแล้ว' };
    // The last address is the one our own proxy saw. Earlier ones come from the sender and can be made up.
    const ip = (await headers()).get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? 'unknown';
    if (overLimit(`request:${ip}`, 10, 60) || overLimit('request:all', 100, 60)) {
      throw new UserError(`แจ้งซ่อมบ่อยเกินไป รอสักครู่ หรือโทร ${COMPANY.phone}`);
    }
    const asset = await db.asset.findFirst({ where: { publicCode: code, ...IN_USE } });
    if (!asset) throw new UserError(`ฉลากนี้ใช้ไม่ได้แล้ว โทร ${COMPANY.phone}`);
    if (await db.repairJob.findUnique({ where: { openFor: asset.id } })) throw new UserError('เครื่องนี้แจ้งซ่อมไว้แล้ว');

    const picture = photoIn(photo);
    file = picture ? await saveImage(picture) : null;
    await db.$transaction(async (tx) => {
      const { job } = await openRepair(tx, 'REQUESTED', { ...contact, assetId: asset.id, customerId: asset.customerId });
      if (file) await tx.image.create({ data: { repairId: job.id, file } });
      await notify(tx, `new:${job.id}`, `ลูกค้าแจ้งซ่อม ${jobNo(job.id)}\n${machineName(asset)} ${asset.serial}\n${contact.symptom.slice(0, 200)}`, `/repairs/${job.id}`);
    });
  } catch (error) {
    if (file) await deleteImage(file);
    return failure(error);
  }
  after(sendPending);
  refresh();
  return { message: 'แจ้งซ่อมแล้ว' };
}
