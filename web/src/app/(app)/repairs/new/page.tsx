import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { IN_USE, machineName, searchAssets, typeLabel } from '@/lib/assets';
import { requireUser } from '@/lib/auth';
import { showDay, thaiDay } from '@/lib/dates';
import { db } from '@/lib/db';
import { technicians } from '@/lib/options';
import { isAdmin } from '@/lib/permissions';
import { jobNo, warrantyEnd } from '@/lib/repairs';
import { idFrom, param, withParams, type SearchParams } from '@/lib/urls';
import { ActionForm, Select, Submit } from '@/ui/form';
import { PageHead, Search } from '@/ui/parts';
import { PhotoInput } from '@/ui/photo-input';

import { createRepair } from '../actions';
import { IntakeFields } from '../fields';

export const metadata: Metadata = { title: 'เปิดงานซ่อม' };

/** Step one: find the machine. A scanner fills the box and presses Enter by itself. */
async function FindMachine({ q }: { q: string }) {
  const assets = q ? await db.asset.findMany({
    where: { AND: [IN_USE, searchAssets(q)] }, take: 20, orderBy: { id: 'desc' }, include: { customer: { select: { name: true } } },
  }) : [];
  if (assets.length === 1 && (/\/(s|assets)\//.test(q) || [assets[0].serial, assets[0].tag].some((v) => v?.toLowerCase() === q.toLowerCase()))) {
    redirect(`/repairs/new?asset=${assets[0].id}`);
  }
  const serial = q.includes('/') ? undefined : q;
  return (
    <>
      <PageHead title="เปิดงานซ่อม" note="เลือกเครื่องก่อน ยิงบาร์โค้ด Serial สแกนฉลาก หรือพิมพ์ค้นหา" />
      <Search q={q} placeholder="Serial รหัสเครื่อง รุ่น หรือชื่อลูกค้า" autoFocus />
      {assets.length > 0 ? (
        <ul className="panel mb-4 divide-y">
          {assets.map((asset) => (
            <li key={asset.id}>
              <Link href={`/repairs/new?asset=${asset.id}`} className="flex flex-wrap items-baseline justify-between gap-x-6 py-2.5 hover:text-brand">
                <span><b className="font-semibold">{machineName(asset)}</b> {asset.serial}</span>
                <span className="note">{[asset.tag, asset.customer?.name].filter(Boolean).join(', ')}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {q ? (
        <div className="panel flex flex-wrap items-center justify-between gap-3">
          <p>{assets.length === 0 ? `ไม่พบเครื่องที่ตรงกับ “${q}”` : 'ไม่มีเครื่องที่ต้องการในรายการนี้'}</p>
          <Link className="btn btn-main" href={withParams('/assets/new', { serial, then: 'repair' })}>เพิ่มเครื่องใหม่</Link>
        </div>
      ) : null}
    </>
  );
}

export default async function NewRepairPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const query = await searchParams;
  const asset = await db.asset.findFirst({
    where: { AND: [{ id: idFrom(query.asset) }, IN_USE] },
    include: { customer: true, location: true, repairs: { orderBy: { id: 'desc' }, take: 10 } },
  });
  if (!asset) return <FindMachine q={param(query.q)} />;

  const open = asset.repairs.find((job) => job.openFor === asset.id);
  if (open) {
    return (
      <>
        <PageHead title="เปิดงานซ่อม" />
        <div className="panel space-y-3">
          <p>{machineName(asset)} ({asset.serial}) มีงานซ่อม {jobNo(open.id)} ที่ยังไม่จบ เปิดซ้ำไม่ได้</p>
          <Link className="btn btn-main" href={`/repairs/${open.id}`}>ดูงาน {jobNo(open.id)}</Link>
        </div>
      </>
    );
  }
  const admin = isAdmin(user);
  const staff: (readonly [string | number, string])[] = admin ? await technicians() : [[user.id, 'ฉันทำเอง']];
  const [last] = asset.repairs;
  const fixed = asset.repairs.find((job) => job.outcome === 'FIXED' && job.closedAt);
  const covered = fixed ? warrantyEnd(fixed) : null;
  return (
    <>
      <PageHead title="เปิดงานซ่อม"><Link className="btn" href="/repairs/new">เปลี่ยนเครื่อง</Link></PageHead>
      <div className="panel mb-4">
        <h2>{machineName(asset)}</h2>
        <p className="note">
          {[typeLabel(asset.type), `Serial ${asset.serial}`, asset.tag && `รหัส ${asset.tag}`, asset.customer?.name, asset.location?.name].filter(Boolean).join(', ')}
        </p>
      </div>
      {fixed && covered && covered > new Date() ? (
        <p className="warn mb-4">
          เครื่องนี้อยู่ในประกันงานซ่อมถึง {showDay(covered, 'long')} <Link className="link" href={`/repairs/${fixed.id}`}>ดูงานเดิม {jobNo(fixed.id)}</Link>
        </p>
      ) : null}
      <ActionForm action={createRepair} className="panel space-y-5">
        <input type="hidden" name="assetId" value={asset.id} />
        {/* The customer's own record comes first, then whoever brought it in last time. */}
        <IntakeFields
          today={thaiDay()}
          job={{
            contactName: asset.customer?.contactName ?? asset.customer?.name ?? last?.contactName,
            contactPhone: asset.customer?.phone ?? last?.contactPhone,
            contactAddress: asset.customer?.address ?? last?.contactAddress,
          }}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="ช่าง" name="technicianId" options={staff} empty="ยังไม่มอบหมาย" defaultValue={admin ? '' : user.id} />
          <PhotoInput label="รูปตอนรับเครื่อง" />
        </div>
        <Submit>เปิดงานซ่อม</Submit>
      </ActionForm>
    </>
  );
}
