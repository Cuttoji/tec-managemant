import type { NextRequest } from 'next/server';

import { requireUser } from '@/lib/auth';
import { csvResponse } from '@/lib/csv';
import { parseMonth } from '@/lib/dates';
import { monthlyBills } from '@/lib/meters';

export async function GET(request: NextRequest) {
  await requireUser('admin');
  const month = parseMonth(request.nextUrl.searchParams.get('month'));
  if (!month) return new Response('เดือนไม่ถูกต้อง', { status: 400 });
  const { items } = await monthlyBills(month);
  return csvResponse(`billing-${month.key}`, [
    ['เดือน', 'ลูกค้า', 'สัญญา', 'จำนวนเครื่อง', 'เครื่องที่ยังไม่รวม', 'หน้าขาวดำ', 'ราคาขาวดำ', 'หน้าสี', 'ราคาสี', 'ค่าเช่า', 'ยอดขาวดำ', 'ยอดสี', 'รวม'],
    ...items.map((i) => [
      month.key, i.contract.customer.name, i.contract.name, i.machines.length, i.notCounted,
      i.pagesBw, i.rate ? Number(i.rate.priceBw) : null, i.pagesColor, i.rate ? Number(i.rate.priceColor) : null,
      i.rent, i.amountBw, i.amountColor, i.total,
    ]),
  ]);
}
