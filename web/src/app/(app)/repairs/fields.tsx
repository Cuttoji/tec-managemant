import type { RepairJob } from '@prisma/client';

import { dayValue } from '@/lib/dates';
import { QUOTE, WARRANTY } from '@/lib/repairs';
import { Check, Field, Select, TextArea } from '@/ui/form';

type Values = Partial<Pick<RepairJob,
  'contactName' | 'contactPhone' | 'contactAddress' | 'symptom' | 'request' | 'accessories' | 'warranty' | 'quoteMode' | 'estimate' | 'dueDate' | 'onSite'>>;

/** What is written down when a machine comes in. */
export function IntakeFields({ job = {}, today }: { job?: Values; today: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="ผู้ส่งซ่อม" name="contactName" defaultValue={job.contactName} maxLength={191} required />
      <Field label="เบอร์โทร" name="contactPhone" type="tel" defaultValue={job.contactPhone ?? ''} maxLength={50} />
      <TextArea label="อาการเสีย" name="symptom" defaultValue={job.symptom} required />
      <Field label="วันนัดคืน" name="dueDate" type="date" min={job.dueDate ? undefined : today} defaultValue={dayValue(job.dueDate)} required />
      <Field label="ประเมินราคา (บาท)" name="estimate" inputMode="decimal" defaultValue={job.estimate?.toString()} hint="เว้นว่างถ้าจะแจ้งภายหลัง" />
      <Select label="ประกันสินค้า" name="warranty" options={WARRANTY} defaultValue={job.warranty ?? 'EXPIRED'} />
      <Select label="เรื่องราคา" name="quoteMode" options={QUOTE} defaultValue={job.quoteMode ?? 'CALL'} />
      <TextArea label="สิ่งที่ลูกค้าต้องการเพิ่ม" name="request" rows={2} defaultValue={job.request ?? ''} />
      <TextArea label="อุปกรณ์ที่มากับเครื่อง" name="accessories" rows={2} defaultValue={job.accessories ?? ''} hint="เช่น สายไฟ ถาดกระดาษ ตลับหมึก" />
      <TextArea label="ที่อยู่" name="contactAddress" rows={2} maxLength={1000} defaultValue={job.contactAddress ?? ''} />
      <div className="sm:col-span-full">
        <Check label="ซ่อมที่หน้างานลูกค้า" name="onSite" defaultChecked={job.onSite} hint="ไม่ต้องคืนเครื่อง งานจบเมื่อผู้ดูแลอนุมัติ" />
      </div>
    </div>
  );
}
