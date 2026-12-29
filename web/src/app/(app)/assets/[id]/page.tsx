import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ASSET_STATUS, machineName, typeLabel, type AssetStatus } from '@/lib/assets';
import { requireUser } from '@/lib/auth';
import { parseMonth, showDay, showShortMonth, showTime, thisMonth } from '@/lib/dates';
import { db } from '@/lib/db';
import { num } from '@/lib/format';
import { meterUsage } from '@/lib/meters';
import { can, isAdmin } from '@/lib/permissions';
import { warrantyEnd } from '@/lib/repairs';
import { idFrom } from '@/lib/urls';
import { Columns } from '@/ui/columns';
import { ActionForm, Modal, Submit } from '@/ui/form';
import { Empty, Fact, PageHead } from '@/ui/parts';
import { TICKET, Ticket } from '@/ui/ticket';

import { renewCode, setAssetStatus, updateAsset } from '../actions';
import { AssetFields } from '../fields';

export const metadata: Metadata = { title: 'ครุภัณฑ์' };

/** Pages printed in each of the last 12 months. `readings` is newest first. */
function monthlyUse(readings: { bw: number; color: number; readAt: Date }[]) {
  const [y, m] = thisMonth().split('-').map(Number);
  return Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(y, m - 12 + i, 1)).toISOString().slice(0, 7)).map((key) => {
    const { start, end } = parseMonth(key)!;
    const usage = meterUsage(
      readings.find((r) => r.readAt < start) ?? null,
      readings.find((r) => r.readAt >= start && r.readAt < end) ?? null,
    );
    return { label: showShortMonth(key), values: [usage.usedBw ?? 0, usage.usedColor ?? 0] };
  });
}

export default async function AssetPage({ params }: PageProps<'/assets/[id]'>) {
  const user = await requireUser();
  const id = idFrom((await params).id);
  const asset = await db.asset.findUnique({
    where: { id },
    include: {
      customer: true, location: true, contract: true, addedBy: { select: { name: true } },
      readings: { orderBy: [{ readAt: 'desc' }, { id: 'desc' }] },
      repairs: { orderBy: { id: 'desc' }, include: TICKET },
    },
  });
  if (!asset) notFound();

  const editable = can(user, 'assets');
  const waiting = asset.status === 'PENDING' || asset.status === 'REJECTED';
  const open = asset.repairs.find((job) => job.openFor === asset.id);
  const lastFixed = asset.repairs.find((job) => job.outcome === 'FIXED' && job.closedAt);
  const covered = lastFixed ? warrantyEnd(lastFixed) : null;
  const use = monthlyUse(asset.readings);
  const status = (value: string, label: string, className = 'btn') => (
    <ActionForm action={setAssetStatus} className="">
      <input type="hidden" name="id" value={asset.id} />
      <input type="hidden" name="status" value={value} />
      <Submit className={className}>{label}</Submit>
    </ActionForm>
  );

  return (
    <>
      <PageHead title={machineName(asset)} note={`${typeLabel(asset.type)} ${ASSET_STATUS[asset.status as AssetStatus]}`}>
        {open ? <Link className="btn btn-main" href={`/repairs/${open.id}`}>ดูงานซ่อมที่ทำอยู่</Link> : null}
        {!open && (asset.status === 'ACTIVE' || asset.status === 'PENDING')
          ? <Link className="btn btn-main" href={`/repairs/new?asset=${asset.id}`}>เปิดงานซ่อม</Link> : null}
        <Link className="btn" href={`/assets/labels?id=${asset.id}`}>พิมพ์ฉลาก QR</Link>
        {editable ? (
          <Modal button="แก้ไข" title="แก้ไขข้อมูลเครื่อง">
            <ActionForm action={updateAsset}>
              <input type="hidden" name="id" value={asset.id} />
              <AssetFields asset={asset} withContract />
              <Submit>บันทึก</Submit>
            </ActionForm>
          </Modal>
        ) : null}
      </PageHead>

      {waiting ? (
        <div className="warn mb-4 flex flex-wrap items-center justify-between gap-3">
          <span>
            {asset.status === 'PENDING' ? 'เครื่องนี้รอผู้ดูแลตรวจข้อมูล' : 'เครื่องนี้ไม่ผ่านการตรวจ จึงใช้เปิดงานไม่ได้'}
            {asset.addedBy ? ` เพิ่มโดย ${asset.addedBy.name}` : ''}
          </span>
          {isAdmin(user) ? (
            <span className="flex gap-2">
              {status('ACTIVE', 'ข้อมูลถูกต้อง', 'btn btn-main')}
              {asset.status === 'PENDING' ? status('REJECTED', 'ไม่รับเข้าทะเบียน') : null}
            </span>
          ) : null}
        </div>
      ) : null}
      {covered && covered > new Date() ? <p className="warn mb-4">งานซ่อมครั้งก่อนยังอยู่ในประกันถึง {showDay(covered, 'long')}</p> : null}

      <div className="space-y-6">
        <dl className="panel facts">
          <Fact label="Serial Number">{asset.serial}</Fact>
          <Fact label="รหัสเครื่อง">{asset.tag}</Fact>
          <Fact label="ลูกค้า">{asset.customer ? <Link className="link" href={`/customers/${asset.customer.id}`}>{asset.customer.name}</Link> : null}</Fact>
          <Fact label="สถานที่">{asset.location?.name}</Fact>
          <Fact label="สัญญาเช่า">{asset.contract?.name}</Fact>
          <Fact label="วันที่ซื้อ">{showDay(asset.purchaseDate)}</Fact>
          {asset.spec ? <Fact label="สเปกและหมายเหตุ" wide>{asset.spec}</Fact> : null}
        </dl>

        {asset.type === 'PRINTER' ? (
          <section className="panel space-y-4">
            {asset.readings.length === 0 ? <p>ยังไม่มีเลขมิเตอร์ จดได้ที่หน้า <Link className="link" href="/meters">มิเตอร์</Link></p> : (
              <>
                {use.some((u) => u.values[0] + u.values[1] > 0)
                  ? <Columns title="จำนวนหน้าที่พิมพ์ต่อเดือน" series={['ขาวดำ', 'สี']} data={use} /> : null}
                <details>
                  <summary className="link">เลขมิเตอร์ที่จดไว้ {num(asset.readings.length)} ครั้ง</summary>
                  <div className="table-wrap mt-3">
                    <table className="table">
                      <thead><tr><th>วันที่</th><th className="num">ขาวดำ</th><th className="num">สี</th><th>ที่มา</th></tr></thead>
                      <tbody>
                        {asset.readings.slice(0, 60).map((r) => (
                          <tr key={r.id}>
                            <td>{showTime(r.readAt)}</td><td className="num">{num(r.bw)}</td><td className="num">{num(r.color)}</td>
                            <td>{r.source === 'BRADMIN' ? 'BRAdmin' : 'จดเอง'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </>
            )}
          </section>
        ) : null}

        <section>
          <h2 className="mb-2">ประวัติซ่อม</h2>
          {asset.repairs.length === 0 ? <Empty>เครื่องนี้ยังไม่เคยเปิดงานซ่อม</Empty>
            : <div className="space-y-2">{asset.repairs.map((job) => <Ticket key={job.id} job={job} />)}</div>}
        </section>

        {editable && !waiting ? (
          <div className="flex flex-wrap gap-2 border-t pt-4">
            <Modal button="ออกรหัส QR ใหม่" title="ออกรหัส QR ใหม่">
              <ActionForm action={renewCode}>
                <input type="hidden" name="id" value={asset.id} />
                <p>ใช้เมื่อฉลากหลุดหรือถูกคนอื่นเอาไป ฉลากเดิมจะสแกนไม่ได้ทันที ต้องพิมพ์ฉลากใหม่ติดที่เครื่อง</p>
                <Submit>ออกรหัสใหม่</Submit>
              </ActionForm>
            </Modal>
            {asset.status === 'RETIRED' ? status('ACTIVE', 'นำกลับมาใช้') : (
              <Modal button="ปลดเครื่อง" title="ปลดเครื่องออกจากการใช้งาน" className="btn btn-danger">
                <ActionForm action={setAssetStatus}>
                  <input type="hidden" name="id" value={asset.id} />
                  <input type="hidden" name="status" value="RETIRED" />
                  <p>เครื่องจะไม่ขึ้นในรายการและเปิดงานซ่อมไม่ได้ ประวัติยังอยู่ครบ และนำกลับมาใช้ได้ภายหลัง</p>
                  <Submit className="btn btn-danger">ปลดเครื่อง</Submit>
                </ActionForm>
              </Modal>
            )}
          </div>
        ) : null}
      </div>
    </>
  );
}
