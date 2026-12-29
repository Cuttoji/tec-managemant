import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { IN_USE, machineName, searchAssets } from '@/lib/assets';
import { requireUser } from '@/lib/auth';
import { dayValue, showDay, today } from '@/lib/dates';
import { db } from '@/lib/db';
import { baht, num, rate } from '@/lib/format';
import { can, isAdmin } from '@/lib/permissions';
import { idFrom, param } from '@/lib/urls';
import { ActionForm, Field, Modal, Submit } from '@/ui/form';
import { Empty, Fact, PageHead, Search } from '@/ui/parts';
import { SelectAll } from '@/ui/select-all';
import { TickForm } from '@/ui/tick-form';

import { addMachines, addRate, deleteContract, deleteRate, removeMachine, updateCustomer } from '../actions';
import { ContractForm, CustomerFields, LocationForm } from '../fields';

export const metadata: Metadata = { title: 'ลูกค้า' };

const PICK = 200;

/** Machines without a contract, to tick and add. */
async function MachinePicker({ customerId, contractId, contractName, q }: { customerId: number; contractId: number; contractName: string; q: string }) {
  const machines = await db.asset.findMany({
    where: { AND: [IN_USE, { contractId: null, OR: [{ customerId: null }, { customerId }] }, q ? searchAssets(q) : {}] },
    orderBy: [{ customerId: 'desc' }, { id: 'desc' }], take: PICK, include: { location: { select: { name: true } } },
  });
  return (
    <section className="panel">
      <h2 className="mb-3">เลือกเครื่องเข้าสัญญา {contractName}</h2>
      <Search q={q} placeholder="รหัส Serial รุ่น หรือสถานที่" keep={{ add: String(contractId) }} />
      {machines.length === 0 ? <Empty>ไม่พบเครื่องที่ยังไม่มีสัญญา</Empty> : (
        <TickForm action={addMachines}>
          <input type="hidden" name="contractId" value={contractId} />
          <div className="flex flex-wrap gap-2">
            <Submit>เพิ่มเครื่องที่เลือก</Submit><SelectAll>เลือกทั้งหมด {num(machines.length)}</SelectAll>
            <Link className="btn" href={`/customers/${customerId}`}>เสร็จแล้ว</Link>
          </div>
          <ul className="grid gap-x-6 sm:grid-cols-2">
            {machines.map((m) => (
              <li key={m.id}>
                <label className="flex items-start gap-2 py-1.5">
                  <input type="checkbox" name="id" value={m.id} className="mt-1 size-4 accent-brand" />
                  <span>{machineName(m)} <span className="note block">{[m.serial, m.tag, m.location?.name].filter(Boolean).join(', ')}</span></span>
                </label>
              </li>
            ))}
          </ul>
        </TickForm>
      )}
    </section>
  );
}

export default async function CustomerPage({ params, searchParams }: PageProps<'/customers/[id]'>) {
  const user = await requireUser();
  const id = idFrom((await params).id);
  const query = await searchParams;
  const customer = await db.customer.findUnique({
    where: { id },
    include: {
      locations: { orderBy: { name: 'asc' } },
      contracts: { orderBy: { startDate: 'desc' }, include: { rates: { orderBy: { startDate: 'desc' } } } },
      assets: { orderBy: { id: 'asc' }, include: { location: { select: { name: true } }, contract: { select: { id: true, name: true } } } },
    },
  });
  if (!customer) notFound();
  const admin = isAdmin(user);
  const adding = admin ? customer.contracts.find((c) => c.id === idFrom(query.add)) : undefined;
  const now = today();

  return (
    <>
      <PageHead title={customer.name} note={customer.isActive ? undefined : 'เลิกเป็นลูกค้าแล้ว'}>
        {admin ? (
          <Modal button="แก้ไข" title="แก้ไขลูกค้า">
            <ActionForm action={updateCustomer}>
              <input type="hidden" name="id" value={customer.id} /><CustomerFields customer={customer} /><Submit>บันทึก</Submit>
            </ActionForm>
          </Modal>
        ) : null}
      </PageHead>

      <div className="space-y-8">
        <dl className="panel facts">
          <Fact label="ผู้ติดต่อ">{customer.contactName}</Fact>
          <Fact label="เบอร์โทร">{customer.phone ? <a className="link" href={`tel:${customer.phone}`}>{customer.phone}</a> : null}</Fact>
          <Fact label="อีเมล">{customer.email}</Fact>
          <Fact label="ที่อยู่">{customer.address}</Fact>
          {customer.notes ? <Fact label="หมายเหตุ" wide>{customer.notes}</Fact> : null}
        </dl>

        <section>
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2>สัญญาเช่า</h2>
            {admin ? <Modal button="เพิ่มสัญญา" title="เพิ่มสัญญา" className="btn btn-small"><ContractForm customerId={id} /></Modal> : null}
          </div>
          {customer.contracts.length === 0 ? <Empty>ยังไม่มีสัญญา</Empty> : null}
          <div className="space-y-4">
            {customer.contracts.map((contract) => {
              const machines = customer.assets.filter((a) => a.contractId === contract.id).length;
              const ended = contract.endDate && contract.endDate < now;
              return (
                <article key={contract.id} className="panel space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3>{contract.name}</h3>
                      <p className="note">
                        {showDay(contract.startDate)} ถึง {contract.endDate ? showDay(contract.endDate) : 'ไม่กำหนด'}{ended ? ' (หมดสัญญาแล้ว)' : ''} มี {num(machines)} เครื่อง
                      </p>
                      {contract.notes ? <p className="whitespace-pre-wrap">{contract.notes}</p> : null}
                    </div>
                    {admin ? (
                      <div className="flex flex-wrap gap-2">
                        <Link className="btn btn-small" href={`/customers/${id}?add=${contract.id}`}>เพิ่มเครื่อง</Link>
                        <Modal button="ตั้งราคาใหม่" title={`ตั้งราคา ${contract.name}`} className="btn btn-small">
                          <ActionForm action={addRate}>
                            <input type="hidden" name="contractId" value={contract.id} />
                            <div className="grid gap-4 sm:grid-cols-2">
                              <Field label="ขาวดำ บาทต่อหน้า" name="priceBw" inputMode="decimal" defaultValue={contract.rates[0]?.priceBw.toString()} required />
                              <Field label="สี บาทต่อหน้า" name="priceColor" inputMode="decimal" defaultValue={contract.rates[0]?.priceColor.toString()} required />
                              <Field label="ค่าเช่าต่อเดือน" name="monthlyRent" inputMode="decimal" defaultValue={contract.rates[0]?.monthlyRent.toString() ?? '0'} hint="รวมทุกเครื่องในสัญญา" required wide />
                              <Field label="เริ่มใช้" name="startDate" type="date" defaultValue={dayValue(contract.rates.length > 0 ? now : contract.startDate)} hint="ราคาเดิมที่ไม่กำหนดวันสิ้นสุดจะจบวันก่อนหน้าให้เอง" required />
                              <Field label="ใช้ถึง" name="endDate" type="date" hint="เว้นว่างถ้าใช้ไปเรื่อย ๆ" />
                            </div>
                            <Submit>บันทึกราคา</Submit>
                          </ActionForm>
                        </Modal>
                        <Modal button="แก้ไข" title="แก้ไขสัญญา" className="btn btn-small">
                          <ContractForm contract={contract} customerId={id} />
                          <ActionForm action={deleteContract} className="mt-4 border-t pt-4">
                            <input type="hidden" name="id" value={contract.id} /><Submit className="btn btn-danger">ลบสัญญานี้</Submit>
                          </ActionForm>
                        </Modal>
                      </div>
                    ) : null}
                  </div>
                  {contract.rates.length === 0 ? <p className="warn">ยังไม่ได้ตั้งราคา ยอดเรียกเก็บของสัญญานี้จึงคิดไม่ได้</p> : (
                    <div className="table-wrap">
                      <table className="table">
                        <thead><tr><th>ช่วงที่ใช้</th><th className="num">ขาวดำต่อหน้า</th><th className="num">สีต่อหน้า</th><th className="num">ค่าเช่าต่อเดือน</th>{admin ? <th><span className="sr-only">จัดการ</span></th> : null}</tr></thead>
                        <tbody>
                          {contract.rates.map((r) => (
                            <tr key={r.id}>
                              <td>{showDay(r.startDate)} ถึง {r.endDate ? showDay(r.endDate) : 'ปัจจุบัน'}</td>
                              <td className="num">{rate(r.priceBw)}</td><td className="num">{rate(r.priceColor)}</td><td className="num">{baht(r.monthlyRent)}</td>
                              {admin ? (
                                <td className="text-right">
                                  <Modal button="ลบ" title="ลบราคานี้" className="btn btn-small">
                                    <ActionForm action={deleteRate}>
                                      <input type="hidden" name="id" value={r.id} />
                                      <p>ยอดเรียกเก็บของเดือนที่ใช้ราคานี้จะคิดไม่ได้ จนกว่าจะตั้งราคาใหม่</p>
                                      <Submit className="btn btn-danger">ลบราคา</Submit>
                                    </ActionForm>
                                  </Modal>
                                </td>
                              ) : null}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        {adding ? <MachinePicker customerId={id} contractId={adding.id} contractName={adding.name} q={param(query.q)} /> : null}

        <section>
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2>สถานที่</h2>{can(user, 'locations') ? <LocationForm customerId={id} /> : null}
          </div>
          {customer.locations.length === 0 ? <Empty>ยังไม่มีสถานที่</Empty> : (
            <ul className="panel divide-y">
              {customer.locations.map((location) => (
                <li key={location.id} className="flex items-center justify-between gap-3 py-2">
                  {location.name}{can(user, 'locations') ? <LocationForm location={location} customerId={id} /> : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-2">เครื่องของลูกค้า <span className="font-normal text-faint">{num(customer.assets.length)}</span></h2>
          {customer.assets.length === 0 ? <Empty>ยังไม่มีเครื่อง กด “เพิ่มเครื่อง” ที่สัญญา หรือเลือกลูกค้าในหน้าครุภัณฑ์</Empty> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>เครื่อง</th><th>Serial</th><th>สถานที่</th><th>สัญญา</th>{admin ? <th><span className="sr-only">จัดการ</span></th> : null}</tr></thead>
                <tbody>
                  {customer.assets.map((a) => (
                    <tr key={a.id}>
                      <td><Link className="link" href={`/assets/${a.id}`}>{machineName(a)}</Link></td>
                      <td>{a.serial}</td><td>{a.location?.name ?? '-'}</td><td>{a.contract?.name ?? 'ไม่มี'}</td>
                      {admin ? (
                        <td className="text-right">
                          {a.contract ? (
                            <Modal button="ออกจากสัญญา" title="นำเครื่องออกจากสัญญา" className="btn btn-small">
                              <ActionForm action={removeMachine}>
                                <input type="hidden" name="id" value={a.id} />
                                <p>{machineName(a)} ({a.serial}) จะไม่ถูกนับในยอดเรียกเก็บของสัญญานี้ รวมถึงยอดของเดือนก่อน ๆ ที่เปิดดูย้อนหลัง</p>
                                <Submit className="btn btn-danger">นำออกจากสัญญา</Submit>
                              </ActionForm>
                            </Modal>
                          ) : null}
                        </td>
                      ) : null}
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
