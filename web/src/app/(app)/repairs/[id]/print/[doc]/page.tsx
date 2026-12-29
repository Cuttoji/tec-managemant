import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { machineName, typeLabel } from '@/lib/assets';
import { requireUser } from '@/lib/auth';
import { parseDay, showDay, thaiDay } from '@/lib/dates';
import { db } from '@/lib/db';
import { baht, num } from '@/lib/format';
import { jobNo, PAYMENT, QUOTE, WARRANTY, warrantyEnd } from '@/lib/repairs';
import { ITEM_KIND, repairTotals } from '@/lib/totals';
import { idFrom, oneOf } from '@/lib/urls';
import { CompanyHeader } from '@/ui/company';
import { PrintButton } from '@/ui/form';
import { Qr } from '@/ui/qr';

const DOCS = {
  receipt: { title: 'ใบรับซ่อม', sign: ['ผู้ส่งซ่อม', 'ผู้รับเครื่อง'] },
  quote: { title: 'ใบเสนอราคา', sign: ['ผู้อนุมัติ', 'ผู้เสนอราคา'] },
  return: { title: 'ใบส่งคืนเครื่อง', sign: ['ผู้รับเครื่องคืน', 'ผู้ส่งคืน'] },
};

type Props = PageProps<'/repairs/[id]/print/[doc]'>;

/** The browser uses this as the file name when saving a PDF. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, doc } = await params;
  return { title: { absolute: `${DOCS[oneOf(doc, DOCS) ?? 'receipt'].title} ${jobNo(idFrom(id))}` } };
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2"><dt className="w-32 shrink-0 font-semibold">{label}</dt><dd className="min-w-0 break-words whitespace-pre-wrap">{children || '-'}</dd></div>
  );
}

const day = (at: Date) => showDay(parseDay(thaiDay(at)), 'long');

export default async function PrintPage({ params }: Props) {
  await requireUser();
  const { id: rawId, doc: rawDoc } = await params;
  const doc = oneOf(rawDoc, DOCS);
  const job = await db.repairJob.findUnique({
    where: { id: idFrom(rawId) }, include: { asset: true, customer: true, items: { orderBy: { id: 'asc' } } },
  });
  if (!doc || !job || job.status === 'REQUESTED' || job.status === 'REFUSED') notFound();

  const { title, sign } = DOCS[doc];
  const totals = repairTotals(job.items, job.vat);
  const covered = warrantyEnd(job);
  const date = doc === 'receipt' ? job.receivedAt : doc === 'return' && job.closedAt ? job.closedAt : new Date();
  const appUrl = process.env.APP_URL?.replace(/\/$/, '');
  const cell = 'border border-neutral-400 p-1.5';

  return (
    <>
      <div className="no-print mb-4 flex justify-between gap-2">
        <Link className="btn" href={`/repairs/${job.id}`}>กลับไปที่งาน</Link><PrintButton />
      </div>
      {/* On a phone the sheet keeps its shape and scrolls sideways. */}
      <div className="overflow-x-auto print:overflow-visible">
        <article className="mx-auto w-[210mm] space-y-4 bg-white p-8 text-sm text-black print:w-auto print:p-0">
          <header className="space-y-2 border-b-2 border-black pb-3">
            <CompanyHeader />
            <div className="flex items-end justify-between gap-4">
              <h1 className="text-xl">{title}</h1>
              <div className="ml-auto text-right"><p className="font-semibold">เลขที่ {jobNo(job.id)}</p><p>วันที่ {day(date)}</p></div>
              {appUrl ? (
                <div className="text-center text-[10px]"><Qr value={`${appUrl}/s/${job.asset.publicCode}`} size={60} />สแกนดูสถานะ</div>
              ) : null}
            </div>
          </header>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-1">
            <Row label="ลูกค้า">{job.customer ? `${job.customer.name}\n(${job.contactName})` : job.contactName}</Row>
            <Row label="โทรศัพท์">{job.contactPhone}</Row>
            <Row label="เครื่อง">{typeLabel(job.asset.type)} {machineName(job.asset)}</Row>
            <Row label="Serial Number">{job.asset.serial}</Row>
            {job.contactAddress ? <Row label="ที่อยู่">{job.contactAddress}</Row> : null}
            <Row label="ประกันสินค้า">{WARRANTY[job.warranty as keyof typeof WARRANTY]}</Row>
          </dl>

          <dl className="space-y-1 border-t border-neutral-400 pt-3">
            <Row label="อาการเสีย">{job.symptom}</Row>
            {doc === 'receipt' ? (
              <>
                <Row label="ความต้องการเพิ่ม">{job.request}</Row>
                <Row label="สิ่งที่นำมาด้วย">{job.accessories}</Row>
                <Row label="เรื่องราคา">{QUOTE[job.quoteMode as keyof typeof QUOTE]}</Row>
                <Row label="ประเมินราคา">{job.estimate ? `${baht(job.estimate)} บาท` : 'แจ้งภายหลัง'}</Row>
                <Row label="นัดส่งคืน">{showDay(job.dueDate, 'long')}</Row>
              </>
            ) : null}
            {doc === 'return' ? (
              <>
                <Row label="ผลการซ่อม">{job.outcome === 'CANCELLED' ? 'ยกเลิกซ่อม' : job.result}</Row>
                <Row label="การชำระเงิน">{job.payment ? PAYMENT[job.payment as keyof typeof PAYMENT] : 'ยังไม่ได้บันทึกการคืน'}</Row>
                <Row label="ประกันงานซ่อม">{covered ? `${job.warrantyDays} วัน ถึง ${day(covered)}` : job.warrantyDays ? `${job.warrantyDays} วัน นับจากวันคืน` : 'ไม่มี'}</Row>
              </>
            ) : null}
          </dl>

          {doc !== 'receipt' ? (
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={`${cell} w-10`}>ที่</th><th className={`${cell} text-left`}>รายการ</th><th className={`${cell} w-16 text-right`}>จำนวน</th>
                  <th className={`${cell} w-28 text-right`}>ราคาต่อหน่วย</th><th className={`${cell} w-28 text-right`}>รวม</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {job.items.map((item, index) => (
                  <tr key={item.id} className="break-inside-avoid">
                    <td className={`${cell} text-center`}>{index + 1}</td>
                    <td className={cell}>{ITEM_KIND[item.kind as keyof typeof ITEM_KIND]}: {item.description}</td>
                    <td className={`${cell} text-right`}>{num(item.qty)}</td>
                    <td className={`${cell} text-right`}>{baht(item.unitPrice)}</td>
                    <td className={`${cell} text-right`}>{baht(repairTotals([item], false).total)}</td>
                  </tr>
                ))}
                {job.items.length === 0 ? <tr><td colSpan={5} className={`${cell} text-center`}>ไม่มีรายการคิดเงิน</td></tr> : null}
                {job.vat ? (
                  <>
                    <tr><td colSpan={4} className={`${cell} text-right`}>ก่อนภาษี</td><td className={`${cell} text-right`}>{baht(totals.subtotal)}</td></tr>
                    <tr><td colSpan={4} className={`${cell} text-right`}>VAT 7%</td><td className={`${cell} text-right`}>{baht(totals.tax)}</td></tr>
                  </>
                ) : null}
                <tr className="font-bold"><td colSpan={4} className={`${cell} text-right`}>รวมทั้งสิ้น (บาท)</td><td className={`${cell} text-right`}>{baht(totals.total)}</td></tr>
              </tbody>
            </table>
          ) : null}

          <div className="grid break-inside-avoid grid-cols-2 gap-10 pt-12 text-center">
            {sign.map((role) => (
              <div key={role}><p className="border-t border-black pt-1">{role}</p><p className="mt-2">วันที่ ______ / ______ / ______</p></div>
            ))}
          </div>
        </article>
      </div>
    </>
  );
}
