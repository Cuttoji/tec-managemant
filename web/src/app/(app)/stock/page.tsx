import type { Prisma } from '@prisma/client';
import type { Metadata } from 'next';
import Link from 'next/link';

import { requireUser } from '@/lib/auth';
import { dayValue, showDay, showTime, today } from '@/lib/dates';
import { db } from '@/lib/db';
import { baht, num } from '@/lib/format';
import { technicians } from '@/lib/options';
import { can } from '@/lib/permissions';
import { jobNo } from '@/lib/repairs';
import { CLAIM_STATUS, MOVEMENTS, PART_KINDS, type MovementType } from '@/lib/stock';
import { oneOf, pageFrom, param, type SearchParams } from '@/lib/urls';
import { ActionForm, Check, Field, Modal, Select, Submit, TextArea } from '@/ui/form';
import { Empty, PAGE_SIZE, PageHead, Pager, Search, Tabs } from '@/ui/parts';

import { closeClaim, createClaim, createPart, receive, recount, transfer, updatePart } from './actions';

export const metadata: Metadata = { title: 'อะไหล่' };

const TABS = { balance: 'คงเหลือ', moves: 'เคลื่อนไหว', parts: 'รายการอะไหล่', claims: 'เคลม' };

const partWhere = (q: string): Prisma.PartWhereInput => ({ OR: [{ code: { contains: q } }, { name: { contains: q } }] });

async function Balances({ q, manage }: { q: string; manage: boolean }) {
  const [parts, staff] = await Promise.all([
    db.part.findMany({
      where: { isActive: true, ...partWhere(q) }, orderBy: { code: 'asc' },
      include: { balances: { where: { qty: { gt: 0 } }, include: { location: true }, orderBy: { locationId: 'asc' } } },
    }),
    manage ? technicians() : [],
  ]);
  if (parts.length === 0) return <Empty>{q ? 'ไม่พบอะไหล่ที่ค้นหา' : 'ยังไม่มีอะไหล่ เพิ่มที่แท็บ “รายการอะไหล่” ก่อน แล้วรับของเข้า'}</Empty>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>อะไหล่</th><th>อยู่ที่</th><th className="num">คงเหลือ</th>{manage ? <th><span className="sr-only">จัดการ</span></th> : null}</tr></thead>
        <tbody>
          {parts.flatMap((part) => {
            const central = part.balances.find((b) => b.location.type === 'CENTRAL')?.qty ?? 0;
            const low = part.minQty !== null && central <= part.minQty;
            const name = (
              <td><b className="font-semibold">{part.name}</b><span className="note block">{part.code}</span>
                {low ? <span className="block text-sm font-medium text-danger">คลังกลางใกล้หมด (ขั้นต่ำ {num(part.minQty!)})</span> : null}</td>
            );
            if (part.balances.length === 0) {
              return [<tr key={part.id}>{name}<td>-</td><td className="num">0</td>{manage ? <td /> : null}</tr>];
            }
            return part.balances.map((b, index) => (
              <tr key={`${part.id}-${b.locationId}`}>
                {index === 0 ? name : <td />}
                <td>{b.location.name}</td>
                <td className="num">{num(b.qty)} {part.unit}</td>
                {manage ? (
                  <td>
                    <div className="flex justify-end gap-2">
                      <Modal button="โอน" title={`โอน ${part.name}`} className="btn btn-small">
                        <ActionForm action={transfer}>
                          <input type="hidden" name="partId" value={part.id} /><input type="hidden" name="locationId" value={b.locationId} />
                          <p>จาก {b.location.name} มี {num(b.qty)} {part.unit}</p>
                          <Select
                            label="ไปที่" name="toUserId" options={staff.filter(([id]) => id !== b.location.userId)}
                            empty={b.location.type === 'CENTRAL' ? 'เลือกช่าง' : 'คลังกลาง'} required={b.location.type === 'CENTRAL'}
                          />
                          <Field label="จำนวน" name="qty" type="number" min={1} max={b.qty} required />
                          <Field label="หมายเหตุ" name="note" maxLength={500} />
                          <Submit>โอน</Submit>
                        </ActionForm>
                      </Modal>
                      <Modal button="ปรับยอด" title={`ปรับยอด ${part.name}`} className="btn btn-small">
                        <ActionForm action={recount}>
                          <input type="hidden" name="partId" value={part.id} /><input type="hidden" name="locationId" value={b.locationId} />
                          <input type="hidden" name="seen" value={b.qty} />
                          <p>{b.location.name} ในระบบมี {num(b.qty)} {part.unit}</p>
                          <Field label="นับได้จริง" name="counted" type="number" min={0} required />
                          <Field label="เหตุผล" name="note" maxLength={500} hint="เช่น นับสต็อกสิ้นเดือน ของเสียหาย" required />
                          <Submit>ปรับยอด</Submit>
                        </ActionForm>
                      </Modal>
                    </div>
                  </td>
                ) : null}
              </tr>
            ));
          })}
        </tbody>
      </table>
    </div>
  );
}

async function Moves({ q, page, manage }: { q: string; page: number; manage: boolean }) {
  const where: Prisma.StockMovementWhereInput = q ? { part: partWhere(q) } : {};
  const [rows, total] = await Promise.all([
    db.stockMovement.findMany({
      where, orderBy: { id: 'desc' }, take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE,
      include: { part: true, location: true, user: { select: { name: true } } },
    }),
    db.stockMovement.count({ where }),
  ]);
  if (total === 0) return <Empty>ยังไม่มีการรับเข้า โอน หรือเบิก</Empty>;
  return (
    <>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>เวลา</th><th>รายการ</th><th>อะไหล่</th><th>ที่</th><th className="num">จำนวน</th><th className="num">เหลือ</th>{manage ? <th className="num">ต้นทุน</th> : null}<th>ใคร</th></tr></thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <td className="whitespace-nowrap">{showTime(m.createdAt)}</td>
                <td>
                  {MOVEMENTS[m.type as MovementType]}{m.type === 'TRANSFER' ? (m.qty > 0 ? 'เข้า' : 'ออก') : ''}
                  {m.repairId ? <> <Link className="link" href={`/repairs/${m.repairId}`}>{jobNo(m.repairId)}</Link></> : null}
                  {m.note ? <span className="note block">{m.note}</span> : null}
                </td>
                <td>{m.part.name}<span className="note block">{m.part.code}</span></td>
                <td>{m.location.name}</td>
                <td className="num">{m.qty > 0 ? '+' : ''}{num(m.qty)}</td>
                <td className="num">{num(m.balanceAfter)}</td>
                {manage ? <td className="num">{m.cost ? baht(m.cost) : '-'}</td> : null}
                <td>{m.user.name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager path="/stock" params={{ tab: 'moves', q }} page={page} total={total} />
    </>
  );
}

async function Parts({ q, manage }: { q: string; manage: boolean }) {
  const parts = await db.part.findMany({ where: partWhere(q), orderBy: [{ isActive: 'desc' }, { code: 'asc' }] });
  if (parts.length === 0) return <Empty>ยังไม่มีรายการอะไหล่</Empty>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>รหัส</th><th>ชื่อ</th><th>ชนิด</th><th>หน่วย</th><th className="num">ขั้นต่ำ</th>{manage ? <th><span className="sr-only">จัดการ</span></th> : null}</tr></thead>
        <tbody>
          {parts.map((part) => (
            <tr key={part.id} className={part.isActive ? '' : 'text-faint'}>
              <td>{part.code}</td><td className="font-medium">{part.name}{part.isActive ? '' : ' (เลิกใช้)'}</td>
              <td>{PART_KINDS[part.kind as keyof typeof PART_KINDS]}</td><td>{part.unit}</td><td className="num">{part.minQty === null ? '-' : num(part.minQty)}</td>
              {manage ? (
                <td className="text-right">
                  <Modal button="แก้ไข" title={`แก้ไข ${part.name}`} className="btn btn-small">
                    <ActionForm action={updatePart}>
                      <input type="hidden" name="id" value={part.id} /><PartFields part={part} />
                      <Check label="ยังใช้รายการนี้อยู่" name="isActive" defaultChecked={part.isActive} /><Submit>บันทึก</Submit>
                    </ActionForm>
                  </Modal>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const PartFields = ({ part }: { part?: { code: string; name: string; unit: string; minQty: number | null } }) => (
  <div className="grid gap-4 sm:grid-cols-2">
    <Field label="รหัส" name="code" defaultValue={part?.code} maxLength={50} required />
    <Field label="หน่วย" name="unit" defaultValue={part?.unit ?? 'ชิ้น'} maxLength={30} required />
    <Field label="ชื่อ" name="name" defaultValue={part?.name} maxLength={191} required wide />
    <Field label="เตือนเมื่อเหลือไม่เกิน" name="minQty" type="number" min={0} defaultValue={part?.minQty ?? ''} hint="นับเฉพาะคลังกลาง เว้นว่างถ้าไม่ต้องเตือน" wide />
  </div>
);

async function Claims({ q, manage }: { q: string; manage: boolean }) {
  const contains = { contains: q };
  const claims = await db.claim.findMany({
    where: { OR: [{ number: contains }, { supplier: contains }, { part: partWhere(q) }] },
    orderBy: { id: 'desc' }, take: 200, include: { part: true },
  });
  if (claims.length === 0) return <Empty>ยังไม่มีใบเคลม</Empty>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>เลขที่</th><th>ผู้ขาย</th><th>อะไหล่</th><th className="num">จำนวน</th><th>ส่งเมื่อ</th><th>ผล</th></tr></thead>
        <tbody>
          {claims.map((claim) => (
            <tr key={claim.id}>
              <td className="font-medium">{claim.number}</td>
              <td>{claim.supplier}{claim.note ? <span className="note block">{claim.note}</span> : null}</td>
              <td>{claim.part.name}</td><td className="num">{num(claim.qty)}</td><td className="whitespace-nowrap">{showDay(claim.sentDate)}</td>
              <td>
                {CLAIM_STATUS[claim.status as keyof typeof CLAIM_STATUS]} {claim.closedAt ? <span className="note">{showTime(claim.closedAt)}</span> : null}
                {manage && claim.status === 'PENDING' ? (
                  <Modal button="บันทึกผล" title={`ผลเคลม ${claim.number}`} className="btn btn-small ml-2">
                    <ActionForm action={closeClaim}>
                      <input type="hidden" name="id" value={claim.id} />
                      <Select label="ผล" name="status" options={{ RECEIVED: 'ได้ของแล้ว เพิ่มเข้าคลังกลาง', REJECTED: 'เคลมไม่ผ่าน' }} required />
                      <p className="note">บันทึกแล้วแก้ไม่ได้</p><Submit>บันทึกผล</Submit>
                    </ActionForm>
                  </Modal>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function StockPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const query = await searchParams;
  const tab = oneOf(query.tab, TABS) ?? 'balance';
  const q = param(query.q);
  const manage = can(user, 'stock');
  const parts = manage ? await db.part.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } }) : [];
  const options = (list: typeof parts) => list.map((p) => [p.id, `${p.code} ${p.name}`] as const);

  return (
    <>
      <PageHead title="อะไหล่">
        {manage && tab !== 'parts' && tab !== 'claims' && parts.length > 0 ? (
          <Modal button="รับของเข้า" title="รับของเข้าคลังกลาง" className="btn btn-main">
            <ActionForm action={receive}>
              <Select label="อะไหล่" name="partId" options={options(parts)} empty="เลือก" required />
              <Field label="จำนวน" name="qty" type="number" min={1} required />
              <Field label="ต้นทุนต่อหน่วย (บาท)" name="unitCost" inputMode="decimal" hint="ต้องใส่สำหรับหมึก ดรัม และวัสดุสิ้นเปลือง" />
              <Field label="หมายเหตุ" name="note" maxLength={500} hint="เช่น เลขที่ใบส่งของ" />
              <Submit>รับเข้า</Submit>
            </ActionForm>
          </Modal>
        ) : null}
        {manage && tab === 'parts' ? (
          <Modal button="เพิ่มรายการ" title="เพิ่มรายการอะไหล่" className="btn btn-main">
            <ActionForm action={createPart}>
              <PartFields />
              <Select label="ชนิด" name="kind" options={PART_KINDS} hint="เลือกแล้วเปลี่ยนไม่ได้ วัสดุสิ้นเปลืองจะเก็บต้นทุนทุกครั้งที่รับเข้า" required />
              <Submit>เพิ่มรายการ</Submit>
            </ActionForm>
          </Modal>
        ) : null}
        {manage && tab === 'claims' ? (
          <Modal button="ส่งเคลม" title="บันทึกการส่งเคลม" className="btn btn-main">
            <ActionForm action={createClaim}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="เลขที่ใบเคลม" name="number" maxLength={100} required />
                <Field label="วันที่ส่ง" name="sentDate" type="date" defaultValue={dayValue(today())} max={dayValue(today())} required />
                <Field label="ผู้ขาย" name="supplier" maxLength={191} required wide />
                <Select label="อะไหล่" name="partId" options={options(parts.filter((p) => p.kind === 'PART'))} empty="เลือก" required />
                <Field label="จำนวน" name="qty" type="number" min={1} defaultValue={1} required />
                <TextArea label="หมายเหตุ" name="note" rows={2} maxLength={500} />
              </div>
              <Submit>บันทึก</Submit>
            </ActionForm>
          </Modal>
        ) : null}
      </PageHead>
      <Tabs current={tab} items={Object.entries(TABS).map(([key, label]) => ({ key, label, href: `/stock?tab=${key}` }))} />
      <Search q={q} placeholder={tab === 'claims' ? 'เลขที่ ผู้ขาย หรืออะไหล่' : 'รหัสหรือชื่ออะไหล่'} keep={{ tab }} />
      {tab === 'balance' ? <Balances q={q} manage={manage} /> : null}
      {tab === 'moves' ? <Moves q={q} page={pageFrom(query.page)} manage={manage} /> : null}
      {tab === 'parts' ? <Parts q={q} manage={manage} /> : null}
      {tab === 'claims' ? <Claims q={q} manage={manage} /> : null}
    </>
  );
}
