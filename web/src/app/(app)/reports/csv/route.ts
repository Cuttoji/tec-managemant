import type { NextRequest } from 'next/server';

import { machineName } from '@/lib/assets';
import { requireUser } from '@/lib/auth';
import { csvResponse } from '@/lib/csv';
import { thaiDay } from '@/lib/dates';
import { partsUsed, rangeFrom, repairsIn } from '@/lib/reports';
import { jobNo, PAYMENT, statusLabel } from '@/lib/repairs';
import { repairTotals } from '@/lib/totals';

export async function GET(request: NextRequest) {
  await requireUser();
  const query = request.nextUrl.searchParams;
  const range = rangeFrom(query.get('from') ?? undefined, query.get('to') ?? undefined);
  const name = `${range.from.key}-to-${range.to.key}`;
  if (query.get('kind') === 'parts') {
    return csvResponse(`parts-${name}`, [
      ['เครื่อง', 'Serial', 'รหัสเครื่อง', 'ลูกค้า', 'รหัสอะไหล่', 'อะไหล่', 'จำนวน', 'หน่วย', 'ใช้ล่าสุด'],
      ...(await partsUsed(range)).map(({ asset, part, qty, lastAt }) => [
        machineName(asset), asset.serial, asset.tag, asset.customer?.name ?? null, part.code, part.name, qty, part.unit, thaiDay(lastAt),
      ]),
    ]);
  }
  return csvResponse(`repairs-${name}`, [
    ['เลขงาน', 'วันที่รับ', 'วันที่จบ', 'สถานะ', 'ผล', 'เครื่อง', 'Serial', 'ลูกค้า', 'ผู้ส่งซ่อม', 'ช่าง', 'อาการ', 'ผลซ่อม', 'รวมเงิน', 'การชำระเงิน'],
    ...(await repairsIn(range)).map((job) => [
      jobNo(job.id), thaiDay(job.receivedAt), job.closedAt && thaiDay(job.closedAt), statusLabel(job),
      job.outcome === 'FIXED' ? 'ซ่อมเสร็จ' : job.outcome === 'CANCELLED' ? 'ยกเลิก' : null,
      machineName(job.asset), job.asset.serial, job.customer?.name ?? null, job.contactName, job.technician?.name ?? null, job.symptom, job.result,
      repairTotals(job.items, job.vat).total, job.payment && PAYMENT[job.payment as keyof typeof PAYMENT],
    ]),
  ]);
}
