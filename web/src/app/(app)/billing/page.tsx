import type { Metadata } from 'next';
import Link from 'next/link';

import { machineName } from '@/lib/assets';
import { requireUser } from '@/lib/auth';
import { parseMonth, showMonth, thisMonth } from '@/lib/dates';
import { baht, num, rate as price } from '@/lib/format';
import { METER_STATUS, monthlyBills } from '@/lib/meters';
import { param, type SearchParams } from '@/lib/urls';
import { CompanyHeader } from '@/ui/company';
import { PrintButton } from '@/ui/form';
import { Empty, MonthPicker, PageHead } from '@/ui/parts';

export const metadata: Metadata = { title: 'ยอดเรียกเก็บ' };

export default async function BillingPage({ searchParams }: { searchParams: SearchParams }) {
  await requireUser('admin');
  const month = parseMonth(param((await searchParams).month)) ?? parseMonth(thisMonth())!;
  const { items, withoutContract } = await monthlyBills(month);
  const incomplete = items.filter((i) => !i.rate || i.notCounted > 0).length;
  const total = items.reduce((sum, i) => sum + Math.round((i.total ?? 0) * 100), 0) / 100;

  return (
    <>
      <div className="mb-4 hidden border-b-2 border-black pb-3 print:block"><CompanyHeader /></div>
      <PageHead title={`ยอดเรียกเก็บ ${showMonth(month.key)}`} note={month.key >= thisMonth() ? 'เดือนนี้ยังไม่จบ ยอดยังเปลี่ยนได้' : undefined}>
        <a className="btn" href={`/billing/csv?month=${month.key}`}>ส่งออก Excel (CSV)</a><PrintButton />
      </PageHead>
      <div className="mb-4"><MonthPicker path="/billing" month={month.key} /></div>
      {incomplete > 0 ? <p className="warn mb-3">ยอดยังไม่ครบ {num(incomplete)} สัญญา เพราะยังไม่ได้จดมิเตอร์หรือยังไม่ได้ตั้งราคา</p> : null}
      {withoutContract > 0 ? (
        <p className="warn no-print mb-3">
          มีเครื่องพิมพ์ {num(withoutContract)} เครื่องที่ไม่อยู่ในสัญญาใด จึงไม่ถูกคิดเงิน เพิ่มเข้าสัญญาได้ที่หน้า <Link className="link" href="/customers">ลูกค้า</Link>
        </p>
      ) : null}
      {items.length === 0 ? <Empty>ไม่มีสัญญาที่มีผลในเดือนนี้</Empty> : (
        <div className="space-y-4">
          {items.map((item) => (
            <article key={item.contract.id} className="panel break-inside-avoid space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
                <div>
                  <h2><Link className="link" href={`/customers/${item.contract.customerId}`}>{item.contract.customer.name}</Link></h2>
                  <p className="note">{item.contract.name}, {num(item.machines.length)} เครื่อง</p>
                </div>
                <p className="text-right"><b className="text-xl tabular-nums">{item.total === null ? 'ยังไม่ได้ตั้งราคา' : `${baht(item.total)} บาท`}</b></p>
              </div>
              {item.rate ? (
                <table className="table">
                  <tbody>
                    <tr><td>ค่าเช่า</td><td className="num" /><td className="num">{baht(item.rent!)}</td></tr>
                    <tr><td>ขาวดำ</td><td className="num">{num(item.pagesBw)} หน้า × {price(item.rate.priceBw)}</td><td className="num">{baht(item.amountBw!)}</td></tr>
                    <tr><td>สี</td><td className="num">{num(item.pagesColor)} หน้า × {price(item.rate.priceColor)}</td><td className="num">{baht(item.amountColor!)}</td></tr>
                  </tbody>
                </table>
              ) : null}
              {item.notCounted > 0 ? (
                <p className="warn">
                  ยังไม่รวม {num(item.notCounted)} เครื่องที่เลขไม่ครบ <Link className="link no-print" href={`/meters?month=${month.key}`}>ไปจดมิเตอร์</Link>
                </p>
              ) : null}
              {item.machines.length > 0 ? (
                <details className="no-print">
                  <summary className="link">ดูรายเครื่อง</summary>
                  <div className="table-wrap mt-3">
                    <table className="table">
                      <thead><tr><th>เครื่อง</th><th>Serial</th><th>สถานที่</th><th className="num">ขาวดำ</th><th className="num">สี</th><th>สถานะ</th></tr></thead>
                      <tbody>
                        {item.machines.map((m) => (
                          <tr key={m.asset.id}>
                            <td><Link className="link" href={`/assets/${m.asset.id}`}>{machineName({ type: 'PRINTER', ...m.asset })}</Link></td>
                            <td>{m.asset.serial}</td><td>{m.asset.location?.name ?? '-'}</td>
                            <td className="num">{m.usedBw === null ? '-' : num(m.usedBw)}</td><td className="num">{m.usedColor === null ? '-' : num(m.usedColor)}</td>
                            <td className={m.status === 'OK' ? undefined : 'text-danger'}>{METER_STATUS[m.status]}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              ) : null}
            </article>
          ))}
          <p className="text-right text-lg">รวมทั้งเดือน <b className="text-2xl tabular-nums">{baht(total)}</b> บาท</p>
        </div>
      )}
    </>
  );
}
