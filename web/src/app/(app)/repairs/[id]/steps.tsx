import type { RepairJob } from '@prisma/client';

import { addDays, dayValue, today } from '@/lib/dates';
import { baht } from '@/lib/format';
import type { Actor } from '@/lib/permissions';
import { canStep, PAYMENT, STATUS, WAITING, type StepName } from '@/lib/repairs';
import { ActionForm, Check, Field, Modal, Select, Submit, TextArea } from '@/ui/form';

import { moveRepair } from '../actions';

/** The buttons for what can happen next. Each one asks only for what that step needs. */
export function Steps({ job, user, total }: { job: RepairJob; user: Actor; total: number }) {
  const step = (name: StepName, button: string, title: string, content: React.ReactNode, className = 'btn', submit = button) =>
    canStep(user, job, name) ? (
      <Modal button={button} title={title} className={className}>
        <ActionForm action={moveRepair}>
          <input type="hidden" name="id" value={job.id} />
          <input type="hidden" name="step" value={name} />
          {content}
          <Submit className={className}>{submit}</Submit>
        </ActionForm>
      </Modal>
    ) : null;
  const main = 'btn btn-main';
  const payment = <Select label="การชำระเงิน" name="payment" options={PAYMENT} defaultValue={total > 0 ? 'CASH' : 'FREE'} required />;
  const due = <p>ยอดที่ต้องเก็บ <b className="text-lg tabular-nums">{baht(total)}</b> บาท</p>;

  return (
    <div className="flex flex-wrap gap-2">
      {step('accept', 'รับงาน', 'รับงานที่ลูกค้าแจ้ง', (
        <>
          <Field label="วันนัด" name="dueDate" type="date" min={dayValue(today())} defaultValue={dayValue(addDays(today(), 3))} required />
          <Check label="ซ่อมที่หน้างานลูกค้า" name="onSite" defaultChecked hint="เอาออกถ้าจะยกเครื่องกลับมาซ่อมที่ร้าน" />
        </>
      ), main)}
      {step('refuse', 'ไม่รับแจ้ง', 'ไม่รับแจ้งซ่อมนี้', (
        <TextArea label="เหตุผล" name="note" hint="ลูกค้าไม่เห็นข้อความนี้ โทรแจ้งลูกค้าด้วย" required />
      ), 'btn btn-danger')}

      {step('resume', 'ซ่อมต่อ', 'กลับมาซ่อมต่อ', <TextArea label="หมายเหตุ" name="note" />, main)}
      {step('submit', 'ซ่อมเสร็จ ส่งตรวจ', 'ส่งให้ผู้ดูแลตรวจรับ', (
        <>
          <TextArea label="ผลซ่อม" name="result" rows={4} defaultValue={job.result ?? ''} hint="ทำอะไรไปบ้าง เปลี่ยนอะไร ข้อความนี้พิมพ์ในใบส่งคืน" required />
          <Field label="รับประกันงานซ่อม (วัน)" name="warrantyDays" inputMode="numeric" defaultValue={job.warrantyDays ?? 30} hint="เว้นว่างถ้าไม่รับประกัน" />
        </>
      ), main, 'ส่งตรวจ')}
      {step('wait', job.status === 'REPAIRING' ? 'พักงานไว้รอ' : 'เปลี่ยนเรื่องที่รอ', 'งานนี้รออะไร', (
        <>
          <Select label="รอเรื่อง" name="to" options={WAITING.map((s) => [s, STATUS[s]] as const)} defaultValue={job.status} required />
          <TextArea label="หมายเหตุ" name="note" hint="เช่น สั่งของจากใคร ของเข้าเมื่อไร" />
        </>
      ), 'btn', 'บันทึก')}
      {step('cancel', 'ยกเลิกซ่อม', 'ยกเลิกซ่อม', (
        <>
          <p>{job.onSite ? 'งานจะจบทันที' : 'งานจะไปที่ “พร้อมคืน” เพื่อคืนเครื่องให้ลูกค้า'} ถ้าเบิกอะไหล่ไว้ ให้คืนเข้าคลังด้วย</p>
          <TextArea label="เหตุผล" name="note" hint="เช่น ลูกค้าไม่อนุมัติราคา" required />
        </>
      ), 'btn btn-danger')}

      {step('approve', 'อนุมัติงาน', 'ตรวจรับงาน', (
        <>
          {job.onSite ? <>{due}{payment}</> : <p>งานจะไปที่ “พร้อมคืน” ให้พนักงานคืนเครื่องกับลูกค้า</p>}
          <TextArea label="หมายเหตุ" name="note" />
        </>
      ), main)}
      {step('reject', 'ตีกลับให้แก้', 'ตีกลับให้ช่างแก้', (
        <TextArea label="ต้องแก้อะไร" name="note" hint="ผลซ่อมที่ช่างเขียนไว้ยังอยู่ครบ" required />
      ), 'btn btn-danger', 'ตีกลับ')}

      {step('return', 'คืนเครื่อง', 'คืนเครื่องให้ลูกค้า', (
        <>
          {due}
          <Field label="ผู้รับเครื่อง" name="returnedTo" defaultValue={job.contactName} maxLength={191} required />
          {payment}
          <TextArea label="หมายเหตุ" name="note" />
        </>
      ), main)}
      {step('reopen', 'เปิดงานใหม่', 'เปิดงานนี้อีกครั้ง', (
        <TextArea label="เหตุผล" name="note" hint="งานจะกลับไปที่ “กำลังซ่อม”" required />
      ))}
    </div>
  );
}
