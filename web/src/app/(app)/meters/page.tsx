import type { Metadata } from 'next';

import { machineName, searchAssets } from '@/lib/assets';
import { requireUser } from '@/lib/auth';
import { parseMonth, showMonth, thisMonth } from '@/lib/dates';
import { num } from '@/lib/format';
import { METER_STATUS, monthlyMeters } from '@/lib/meters';
import { isAdmin } from '@/lib/permissions';
import { oneOf, param, type SearchParams } from '@/lib/urls';
import { Empty, MonthPicker, PageHead, Search } from '@/ui/parts';

import { MeterForm, type MeterRow } from './meter-form';

export const metadata: Metadata = { title: 'มิเตอร์' };

export default async function MetersPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const query = await searchParams;
  const q = param(query.q);
  const month = parseMonth(param(query.month)) ?? parseMonth(thisMonth())!;
  const only = oneOf(query.only, METER_STATUS);

  const meters = await monthlyMeters(month, q ? searchAssets(q) : {});
  const shown = only ? meters.filter((m) => m.status === only) : meters;
  const missing = meters.filter((m) => m.status === 'MISSING').length;
  const reading = (r: { bw: number; color: number } | null) => r && { bw: r.bw, color: r.color };
  const rows: MeterRow[] = shown.map(({ asset, previous, current }) => ({
    id: asset.id, name: machineName({ type: 'PRINTER', ...asset }), serial: asset.serial,
    place: [asset.tag, asset.customer?.name, asset.location?.name].filter(Boolean).join(', '),
    previous: reading(previous), current: reading(current),
  }));
  const past = month.key < thisMonth();
  const future = month.key > thisMonth();
  const locked = future || (past && !isAdmin(user));

  return (
    <>
      <PageHead title={`มิเตอร์ ${showMonth(month.key)}`} note={`จดแล้ว ${num(meters.length - missing)} จาก ${num(meters.length)} เครื่อง`} />
      <div className="mb-3"><MonthPicker path="/meters" month={month.key} params={{ q, only }} /></div>
      <Search q={q} placeholder="รหัส Serial รุ่น ลูกค้า หรือสถานที่" keep={{ month: month.key }}>
        <select name="only" defaultValue={only ?? ''} aria-label="แสดง" className="input w-auto">
          <option value="">ทุกเครื่อง</option>
          {Object.entries(METER_STATUS).map(([value, label]) => <option key={value} value={value}>เฉพาะที่{label}</option>)}
        </select>
      </Search>
      {future ? <p className="warn">ยังไม่ถึงเดือนนี้ จึงจดเลขไม่ได้</p> : null}
      {past && locked ? <p className="warn">เดือนนี้จบแล้ว เฉพาะผู้ดูแลแก้เลขได้</p> : null}
      {locked ? null : <p className="note">วางจาก Excel ได้ คัดลอกคอลัมน์ขาวดำและสี แล้ววางที่ช่องแรก ระบบเติมลงมาตามลำดับเครื่องที่เห็น ช่องสีเว้นว่างได้ถ้าเครื่องพิมพ์สีไม่ได้</p>}
      {rows.length === 0 ? <div className="mt-3"><Empty>ไม่มีเครื่องพิมพ์ในกลุ่มนี้</Empty></div>
        : <MeterForm key={`${month.key} ${q} ${only}`} month={month.key} rows={rows} locked={locked} />}
    </>
  );
}
