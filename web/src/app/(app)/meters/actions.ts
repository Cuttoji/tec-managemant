'use server';

import { z } from 'zod';

import { action } from '@/lib/action';
import { audit } from '@/lib/audit';
import { parseMonth } from '@/lib/dates';
import { db } from '@/lib/db';
import { UserError } from '@/lib/errors';
import { f } from '@/lib/fields';
import { saveReadings } from '@/lib/meters';

const pages = z.number().int().min(0).max(2_000_000_000);
const input = z.object({
  month: f.text(7),
  readings: f.json(z.array(z.object({ assetId: z.number().int().positive(), bw: pages, color: pages })).min(1, 'ยังไม่ได้กรอกเลขเครื่องใดเลย').max(2000)),
});

export const saveMeters = action('staff', input, async ({ month: key, readings }, user) => {
  const month = parseMonth(key);
  if (!month) throw new UserError('เดือนไม่ถูกต้อง');
  await db.$transaction(async (tx) => {
    await saveReadings(tx, month, readings, user);
    await audit(tx, user.id, 'meter', null, `จดมิเตอร์ ${key} ${readings.length} เครื่อง`, null, { readings });
  });
  return `บันทึกแล้ว ${readings.length} เครื่อง`;
});
