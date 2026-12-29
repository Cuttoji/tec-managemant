import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { IN_USE, machineName, typeLabel } from '@/lib/assets';
import { getUser } from '@/lib/auth';
import { parseDay, showDay, thaiDay } from '@/lib/dates';
import { db } from '@/lib/db';
import type { Status } from '@/lib/repairs';
import { COMPANY, Logo } from '@/ui/company';
import { ActionForm, Field, Submit, TextArea } from '@/ui/form';
import { PhotoInput } from '@/ui/photo-input';

import { requestRepair } from './actions';

export const metadata: Metadata = { title: 'แจ้งซ่อม', robots: { index: false } };

/** The status in the customer's words. */
const TELL: Partial<Record<Status, string>> = {
  REQUESTED: 'ได้รับแจ้งแล้ว รอช่างติดต่อกลับ', REPAIRING: 'กำลังซ่อม', WAIT_PRICE: 'รอคุณอนุมัติราคา', WAIT_PARTS: 'รออะไหล่',
  CLAIMING: 'ส่งเคลมกับผู้ขาย', REVIEW: 'กำลังตรวจงานก่อนส่งคืน', READY: 'พร้อมคืนเครื่อง',
};

/** Open to everyone with the label: no names, phone numbers, prices or history here. */
export default async function LabelPage({ params }: PageProps<'/s/[code]'>) {
  const { code } = await params;
  const asset = /^[\w-]{22}$/.test(code) ? await db.asset.findFirst({
    where: { publicCode: code, ...IN_USE }, select: { id: true, type: true, brand: true, model: true },
  }) : null;
  if (!asset) notFound();
  if (await getUser()) redirect(`/assets/${asset.id}`);
  const job = await db.repairJob.findUnique({ where: { openFor: asset.id }, select: { status: true, receivedAt: true } });

  return (
    <main className="mx-auto max-w-md space-y-5 p-4 pb-10 sm:pt-8">
      <Logo />
      <header>
        <h1>{job ? 'สถานะงานซ่อม' : 'แจ้งซ่อม'}</h1>
        <p>{typeLabel(asset.type)} {machineName(asset)}</p>
      </header>
      {job ? (
        <section className="panel border-l-4 border-l-brand">
          <p className="text-xl font-bold">{TELL[job.status as Status]}</p>
          <p className="note">แจ้งเมื่อ {showDay(parseDay(thaiDay(job.receivedAt)), 'long')}</p>
        </section>
      ) : (
        <ActionForm action={requestRepair} className="panel space-y-4">
          <input type="hidden" name="code" value={code} />
          <TextArea label="อาการเสีย" name="symptom" maxLength={1000} hint="เช่น กระดาษติด พิมพ์แล้วมีเส้นดำ ขึ้นข้อความเตือน" required />
          <Field label="ชื่อผู้แจ้ง" name="contactName" autoComplete="name" maxLength={100} required />
          <Field label="เบอร์โทรที่ติดต่อได้" name="contactPhone" type="tel" autoComplete="tel" maxLength={30} required />
          <PhotoInput label="รูปอาการเสีย (ถ้ามี)" />
          <div className="absolute -left-[9999px]" aria-hidden><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
          <Submit className="btn btn-main w-full">แจ้งซ่อม</Submit>
        </ActionForm>
      )}
      <p className="note">{job ? 'มีข้อสงสัย' : 'เรื่องด่วน'}โทร <a className="link" href="tel:038860278">{COMPANY.phone}</a> จันทร์ถึงเสาร์ 8:30 - 17:30 น.</p>
    </main>
  );
}
