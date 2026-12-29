import type { Metadata } from 'next';
import Link from 'next/link';

import { machineName } from '@/lib/assets';
import { requireUser } from '@/lib/auth';
import { parseDay, showDay, showMonth, showShortMonth, thaiDay } from '@/lib/dates';
import { num } from '@/lib/format';
import { partsUsed, rangeFrom, repairsIn, summarize } from '@/lib/reports';
import type { SearchParams } from '@/lib/urls';
import { Columns } from '@/ui/columns';
import { Empty, Fact, PageHead } from '@/ui/parts';

export const metadata: Metadata = { title: 'รายงาน' };

const SHOWN = 20;
const day = (at: Date) => showDay(parseDay(thaiDay(at)));

export default async function ReportsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireUser();
  const query = await searchParams;
  const range = rangeFrom(query.from, query.to);
  const [jobs, parts] = await Promise.all([repairsIn(range), partsUsed(range)]);
  const report = summarize(jobs, range);
  const address = `from=${range.from.key}&to=${range.to.key}`;

  return (
    <>
      <PageHead title="รายงาน" note={`${showMonth(range.from.key)} ถึง ${showMonth(range.to.key)}`} />
      <form className="mb-5 flex flex-wrap items-end gap-2">
        <label><span className="mb-1 block text-sm font-medium">ตั้งแต่เดือน</span><input type="month" name="from" defaultValue={range.from.key} className="input w-44" /></label>
        <label><span className="mb-1 block text-sm font-medium">ถึงเดือน</span><input type="month" name="to" defaultValue={range.to.key} className="input w-44" /></label>
        <button className="btn">ดูรายงาน</button>
      </form>

      <div className="space-y-8">
        <section className="panel space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2>งานซ่อม</h2><a className="btn btn-small" href={`/reports/csv?kind=repairs&${address}`}>ส่งออก Excel (CSV)</a>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-5">
            <Fact label="รับแจ้งและรับซ่อม">{num(report.total)} งาน</Fact>
            <Fact label="ซ่อมเสร็จ">{num(report.fixed)} งาน</Fact>
            <Fact label="ยกเลิกซ่อม">{num(report.cancelled)} งาน</Fact>
            <Fact label="ยังไม่จบ">{num(report.open)} งาน</Fact>
            <Fact label="เวลาเฉลี่ยจนจบงาน">{report.averageDays === null ? '-' : `${num(Math.round(report.averageDays * 10) / 10)} วัน`}</Fact>
          </dl>
          {report.total > 0
            ? <Columns title="จำนวนงานต่อเดือน" series={['งาน']} data={report.byMonth.map(([key, count]) => ({ label: showShortMonth(key), values: [count] }))} />
            : <Empty>ไม่มีงานซ่อมในช่วงนี้</Empty>}
        </section>

        {report.byMachine.length > 0 ? (
          <section>
            <h2 className="mb-2">เครื่องที่ซ่อมบ่อย</h2>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>เครื่อง</th><th>Serial</th><th>ลูกค้า</th><th className="num">ครั้ง</th><th>ล่าสุด</th></tr></thead>
                <tbody>
                  {report.byMachine.slice(0, SHOWN).map(({ asset, count, lastAt }) => (
                    <tr key={asset.id}>
                      <td><Link className="link" href={`/assets/${asset.id}`}>{machineName(asset)}</Link></td>
                      <td>{asset.serial}</td><td>{asset.customer?.name ?? '-'}</td><td className="num">{num(count)}</td><td>{day(lastAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        <section>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
            <h2>เครื่องที่เปลี่ยนหมึกหรืออะไหล่บ่อย</h2>
            {parts.length > 0 ? <a className="btn btn-small" href={`/reports/csv?kind=parts&${address}`}>ส่งออก Excel (CSV)</a> : null}
          </div>
          {parts.length === 0 ? <Empty>ไม่มีการเบิกอะไหล่ในช่วงนี้</Empty> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>เครื่อง</th><th>Serial</th><th>อะไหล่</th><th className="num">จำนวน</th><th>ล่าสุด</th></tr></thead>
                <tbody>
                  {parts.slice(0, SHOWN).map(({ asset, part, qty, lastAt }) => (
                    <tr key={`${asset.id}-${part.id}`}>
                      <td><Link className="link" href={`/assets/${asset.id}`}>{machineName(asset)}</Link></td>
                      <td>{asset.serial}</td><td>{part.name}</td><td className="num">{num(qty)} {part.unit}</td><td>{day(lastAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
