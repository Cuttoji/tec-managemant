import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { machineName, typeLabel } from '@/lib/assets';
import { requireUser } from '@/lib/auth';
import { showDay, showTime, thaiDay } from '@/lib/dates';
import { db } from '@/lib/db';
import { baht, num } from '@/lib/format';
import { technicians } from '@/lib/options';
import { can, isAdmin } from '@/lib/permissions';
import {
  canWorkOn, ENDED, jobNo, PAYMENT, QUOTE, STATUS, WARRANTY, warrantyEnd, WORKING, type Status,
} from '@/lib/repairs';
import { ownPlaces, partsOnJob } from '@/lib/stock';
import { ITEM_KIND, repairTotals } from '@/lib/totals';
import { idFrom } from '@/lib/urls';
import { ActionForm, Field, Modal, Select, Submit, TextArea } from '@/ui/form';
import { Empty, Fact, PageHead, StatusMark } from '@/ui/parts';
import { PhotoInput } from '@/ui/photo-input';
import { daysLate, TICKET, Ticket } from '@/ui/ticket';

import { addNote, addPhoto, assignRepair, editRepair, removePhoto, returnPart, takePart } from '../actions';
import { IntakeFields } from '../fields';
import { ItemsForm } from './items-form';
import { Steps } from './steps';

export async function generateMetadata({ params }: PageProps<'/repairs/[id]'>): Promise<Metadata> {
  return { title: `งานซ่อม ${jobNo(idFrom((await params).id))}` };
}

const EVENT = { CONTACT: 'ติดต่อลูกค้า', NOTE: 'บันทึก' };

export default async function RepairPage({ params }: PageProps<'/repairs/[id]'>) {
  const user = await requireUser();
  const id = idFrom((await params).id);
  const job = await db.repairJob.findUnique({
    where: { id },
    include: {
      asset: { include: { location: true } }, customer: true,
      technician: { select: { name: true } }, openedBy: { select: { name: true } }, reviewedBy: { select: { name: true } },
      items: { orderBy: { id: 'asc' } }, images: { orderBy: { id: 'asc' } },
      events: { orderBy: { id: 'desc' }, include: { user: { select: { name: true } } } },
    },
  });
  if (!job) notFound();

  const status = job.status as Status;
  const admin = isAdmin(user);
  const mine = canWorkOn(user, job);
  const ended = ENDED.includes(status);
  const working = WORKING.includes(status);
  const total = repairTotals(job.items, job.vat);
  const [staff, used, history, places, stock] = await Promise.all([
    admin && !ended ? technicians() : [],
    partsOnJob(db, id),
    db.repairJob.findMany({ where: { assetId: job.assetId, id: { not: id } }, orderBy: { id: 'desc' }, take: 5, include: TICKET }),
    mine ? db.stockLocation.findMany({ where: can(user, 'stock') ? {} : ownPlaces(user.id), orderBy: { id: 'asc' } }) : [],
    mine && working ? db.stockBalance.findMany({
      where: { qty: { gt: 0 }, part: { isActive: true }, ...(can(user, 'stock') ? {} : { location: ownPlaces(user.id) }) },
      include: { part: true, location: true }, orderBy: [{ part: { code: 'asc' } }, { locationId: 'asc' }],
    }) : [],
  ]);
  const late = daysLate(job);
  const covered = warrantyEnd(job);

  return (
    <>
      <PageHead
        title={<span className="flex flex-wrap items-baseline gap-x-4">{jobNo(id)} <StatusMark job={job} className="text-lg" /></span>}
        note={<>{machineName(job.asset)} {late > 0 ? <b className="text-danger">เลยกำหนด {late} วัน</b> : null}</>}
      >
        {status !== 'REQUESTED' && status !== 'REFUSED' ? (
          <>
            <Link className="btn" href={`/repairs/${id}/print/receipt`}>ใบรับซ่อม</Link>
            <Link className="btn" href={`/repairs/${id}/print/quote`}>ใบเสนอราคา</Link>
            <Link className="btn" href={`/repairs/${id}/print/return`}>ใบส่งคืน</Link>
          </>
        ) : null}
      </PageHead>

      <div className="space-y-6">
        <section className="panel space-y-3" aria-label="ขั้นต่อไป">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p>
              ช่าง <b>{job.technician?.name ?? 'ยังไม่มี'}</b>
              {job.status === 'REVIEW' && !admin ? <span className="note"> รอผู้ดูแลตรวจรับ</span> : null}
              {!mine && working ? <span className="note"> งานนี้เป็นของช่างคนอื่น คุณดูได้อย่างเดียว</span> : null}
            </p>
            {admin && !ended ? (
              <Modal button="เปลี่ยนช่าง" title="มอบงานให้ช่าง" className="btn btn-small">
                <ActionForm action={assignRepair}>
                  <input type="hidden" name="id" value={id} />
                  <Select label="ช่าง" name="technicianId" options={staff} empty="ยังไม่มอบหมาย" defaultValue={job.technicianId ?? ''} />
                  <Submit>บันทึก</Submit>
                </ActionForm>
              </Modal>
            ) : null}
            {!admin && working && job.technicianId === null ? (
              <ActionForm action={assignRepair} className="">
                <input type="hidden" name="id" value={id} /><input type="hidden" name="technicianId" value={user.id} />
                <Submit className="btn btn-small">รับงานนี้</Submit>
              </ActionForm>
            ) : null}
          </div>
          <Steps job={job} user={user} total={total.total} />
        </section>

        <section className="panel">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2>รายละเอียด</h2>
            {mine && !ended && status !== 'REQUESTED' ? (
              <Modal button="แก้ไข" title="แก้ไขงานซ่อม" className="btn btn-small">
                <ActionForm action={editRepair}>
                  <input type="hidden" name="id" value={id} /><IntakeFields job={job} today={thaiDay()} /><Submit>บันทึก</Submit>
                </ActionForm>
              </Modal>
            ) : null}
          </div>
          <dl className="facts">
            <Fact label="อาการเสีย" wide>{job.symptom}</Fact>
            {job.result ? <Fact label="ผลซ่อม" wide>{job.result}</Fact> : null}
            <Fact label="เครื่อง">
              <Link className="link" href={`/assets/${job.assetId}`}>{machineName(job.asset)}</Link> {typeLabel(job.asset.type)}, Serial {job.asset.serial}
            </Fact>
            <Fact label="สถานที่">{job.onSite ? `ซ่อมที่หน้างาน ${job.asset.location?.name ?? ''}` : 'ซ่อมที่ร้าน'}</Fact>
            <Fact label="ลูกค้า">
              {job.customer ? <><Link className="link" href={`/customers/${job.customer.id}`}>{job.customer.name}</Link>, </> : null}{job.contactName}
            </Fact>
            <Fact label="เบอร์โทร">{job.contactPhone ? <a className="link" href={`tel:${job.contactPhone}`}>{job.contactPhone}</a> : null}</Fact>
            <Fact label="วันนัด">{showDay(job.dueDate, 'long')}</Fact>
            <Fact label="รับเรื่องเมื่อ">{showTime(job.receivedAt)} {job.openedBy ? `โดย ${job.openedBy.name}` : 'ลูกค้าแจ้งผ่าน QR'}</Fact>
            <Fact label="ประกันสินค้า">{WARRANTY[job.warranty as keyof typeof WARRANTY]}</Fact>
            <Fact label="เรื่องราคา">{QUOTE[job.quoteMode as keyof typeof QUOTE]}{job.estimate ? `, ประเมินไว้ ${baht(job.estimate)} บาท` : ''}</Fact>
            {job.request ? <Fact label="สิ่งที่ลูกค้าต้องการเพิ่ม">{job.request}</Fact> : null}
            {job.accessories ? <Fact label="อุปกรณ์ที่มากับเครื่อง">{job.accessories}</Fact> : null}
            {job.contactAddress ? <Fact label="ที่อยู่" wide>{job.contactAddress}</Fact> : null}
            {job.reviewedBy ? <Fact label="ตรวจรับโดย">{job.reviewedBy.name} {showTime(job.reviewedAt)}</Fact> : null}
            {status === 'CLOSED' ? (
              <>
                <Fact label={job.onSite ? 'จบงานเมื่อ' : 'คืนเครื่องเมื่อ'}>{showTime(job.closedAt)} {job.returnedTo ? `ผู้รับ ${job.returnedTo}` : ''}</Fact>
                <Fact label="การชำระเงิน">{PAYMENT[job.payment as keyof typeof PAYMENT]}</Fact>
                <Fact label="ประกันงานซ่อม">{covered ? `ถึง ${showDay(covered)}` : 'ไม่มี'}</Fact>
                {job.returnNote ? <Fact label="หมายเหตุการคืน">{job.returnNote}</Fact> : null}
              </>
            ) : null}
          </dl>
        </section>

        <div className="grid items-start gap-6 lg:grid-cols-2">
          <section className="panel">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2>ราคา</h2>
              {mine && (working || (admin && !ended && status !== 'REQUESTED')) ? (
                <Modal button="แก้ราคา" title="ราคาที่คิดกับลูกค้า" className="btn btn-small">
                  <ItemsForm
                    id={id} vat={job.vat}
                    items={job.items.map((i) => ({ kind: i.kind, description: i.description, qty: String(i.qty), unitPrice: i.unitPrice.toString() }))}
                  />
                </Modal>
              ) : null}
            </div>
            {job.items.length === 0 ? <p className="note">ยังไม่ได้ใส่ราคา</p> : (
              <table className="table">
                <tbody>
                  {job.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.description}<span className="note block">{ITEM_KIND[item.kind as keyof typeof ITEM_KIND]} {num(item.qty)} × {baht(item.unitPrice)}</span></td>
                      <td className="num">{baht(repairTotals([item], false).total)}</td>
                    </tr>
                  ))}
                  {job.vat ? <tr><td>VAT 7%</td><td className="num">{baht(total.tax)}</td></tr> : null}
                  <tr className="font-bold"><td>รวม</td><td className="num">{baht(total.total)}</td></tr>
                </tbody>
              </table>
            )}
          </section>

          <section className="panel">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2>อะไหล่ที่เบิกจากคลัง</h2>
              {mine && working ? (
                <Modal button="เบิกอะไหล่" title="เบิกอะไหล่มาใช้ในงานนี้" className="btn btn-small">
                  {stock.length === 0 ? <p>ไม่มีของในคลังกลางหรือที่อยู่กับคุณ</p> : (
                    <ul className="divide-y">
                      {stock.map((row) => (
                        <li key={`${row.partId}-${row.locationId}`} className="py-3">
                          <ActionForm action={takePart} className="grid grid-cols-[1fr_5rem_auto] items-end gap-2">
                            <input type="hidden" name="id" value={id} />
                            <input type="hidden" name="partId" value={row.partId} />
                            <input type="hidden" name="locationId" value={row.locationId} />
                            <p>{row.part.name}<span className="note block">{row.part.code}, {row.location.name} เหลือ {num(row.qty)} {row.part.unit}</span></p>
                            <Field label="จำนวน" name="qty" type="number" min={1} max={row.qty} defaultValue={1} required />
                            <Submit className="btn">เบิก</Submit>
                          </ActionForm>
                        </li>
                      ))}
                    </ul>
                  )}
                </Modal>
              ) : null}
            </div>
            {used.length === 0 ? <p className="note">ยังไม่ได้เบิก</p> : (
              <ul className="divide-y">
                {used.map(({ part, qty }) => (
                  <li key={part.id} className="flex items-center justify-between gap-3 py-2">
                    <span>{part.name} <b className="tabular-nums">{num(qty)}</b> {part.unit}</span>
                    {mine && places.length > 0 ? (
                      <Modal button="คืน" title={`คืน ${part.name}`} className="btn btn-small">
                        <ActionForm action={returnPart}>
                          <input type="hidden" name="id" value={id} /><input type="hidden" name="partId" value={part.id} />
                          <Field label={`จำนวนที่คืน (เบิกไป ${num(qty)})`} name="qty" type="number" min={1} max={qty} defaultValue={qty} required />
                          <Select label="คืนที่" name="locationId" options={places.map((p) => [p.id, p.name] as const)} required />
                          <Submit>คืนเข้าคลัง</Submit>
                        </ActionForm>
                      </Modal>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {used.length > 0 && job.outcome === 'CANCELLED' ? <p className="warn mt-3">งานนี้ยกเลิกแล้ว แต่อะไหล่ที่เบิกไปยังไม่ได้คืนเข้าคลัง</p> : null}
          </section>
        </div>

        <section className="panel">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2>รูป</h2>
            <Modal button="เพิ่มรูป" title="เพิ่มรูป" className="btn btn-small">
              <ActionForm action={addPhoto}>
                <input type="hidden" name="id" value={id} /><PhotoInput label="ถ่ายรูปหรือเลือกจากเครื่อง" required /><Submit>เพิ่มรูป</Submit>
              </ActionForm>
            </Modal>
          </div>
          {job.images.length === 0 ? <p className="note">ยังไม่มีรูป</p> : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {job.images.map((image, index) => (
                <li key={image.id} className="space-y-1">
                  <a href={`/files/${image.file}`} target="_blank">
                    {/* eslint-disable-next-line @next/next/no-img-element -- private file, served only to signed-in staff */}
                    <img src={`/files/${image.file}`} alt={`รูปที่ ${index + 1} ของงาน ${jobNo(id)}`} loading="lazy" className="aspect-square w-full rounded-md border object-cover" />
                  </a>
                  {!ended && (admin || image.userId === user.id) ? (
                    <Modal button="ลบ" title="ลบรูปนี้" className="btn btn-small">
                      <ActionForm action={removePhoto}>
                        <input type="hidden" name="id" value={image.id} /><p>ลบแล้วกู้คืนไม่ได้</p><Submit className="btn btn-danger">ลบรูป</Submit>
                      </ActionForm>
                    </Modal>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2>ความเคลื่อนไหว</h2>
            <span className="flex gap-2">
              {(['CONTACT', 'NOTE'] as const).map((kind) => (
                <Modal key={kind} button={kind === 'CONTACT' ? 'แจ้งลูกค้าแล้ว' : 'เพิ่มบันทึก'} title={EVENT[kind]} className="btn btn-small">
                  <ActionForm action={addNote}>
                    <input type="hidden" name="id" value={id} /><input type="hidden" name="kind" value={kind} />
                    <TextArea label="รายละเอียด" name="note" hint={kind === 'CONTACT' ? 'แจ้งอะไร ลูกค้าตอบว่าอย่างไร' : undefined} required />
                    <Submit>บันทึก</Submit>
                  </ActionForm>
                </Modal>
              ))}
            </span>
          </div>
          <ol className="space-y-3 border-l-2 pl-4">
            {job.events.map((event) => (
              <li key={event.id}>
                <b className="font-semibold">{event.kind === 'STATUS' ? STATUS[event.status as Status] : EVENT[event.kind as keyof typeof EVENT]}</b>
                <span className="note"> {showTime(event.createdAt)} {event.user?.name ?? 'ลูกค้า'}</span>
                {event.note ? <p className="break-words whitespace-pre-wrap">{event.note}</p> : null}
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="mb-2">เครื่องนี้เคยซ่อม</h2>
          {history.length === 0 ? <Empty>ยังไม่เคยซ่อมมาก่อน</Empty> : <div className="space-y-2">{history.map((old) => <Ticket key={old.id} job={old} />)}</div>}
        </section>
      </div>
    </>
  );
}
