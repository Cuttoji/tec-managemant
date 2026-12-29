import type { Prisma } from '@prisma/client';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { ASSET_STATUS, ASSET_TYPES, IN_USE, machineName, searchAssets, typeLabel, type AssetStatus } from '@/lib/assets';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { num } from '@/lib/format';
import { isAdmin } from '@/lib/permissions';
import { oneOf, pageFrom, param, type SearchParams } from '@/lib/urls';
import { Submit } from '@/ui/form';
import { Empty, PAGE_SIZE, PageHead, Pager, Search } from '@/ui/parts';
import { SelectAll } from '@/ui/select-all';
import { TickForm } from '@/ui/tick-form';

import { acceptAssets } from './actions';

export const metadata: Metadata = { title: 'ครุภัณฑ์' };

export default async function AssetsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const query = await searchParams;
  const q = param(query.q);
  const status = oneOf(query.status, ASSET_STATUS);
  const type = oneOf(query.type, ASSET_TYPES);
  const page = pageFrom(query.page);

  const where: Prisma.AssetWhereInput = { AND: [status ? { status } : IN_USE, { type }, q ? searchAssets(q) : {}] };
  const [assets, total] = await Promise.all([
    db.asset.findMany({
      where, orderBy: { id: 'desc' }, take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE,
      include: { customer: { select: { name: true } }, location: { select: { name: true } } },
    }),
    db.asset.count({ where }),
  ]);
  // A scanned label or a full serial number opens the machine at once.
  if (q && total === 1 && assets[0]) {
    const [only] = assets;
    if (/\/(s|assets)\//.test(q) || [only.serial, only.tag].some((v) => v?.toLowerCase() === q.toLowerCase())) redirect(`/assets/${only.id}`);
  }

  const reviewing = status === 'PENDING' && isAdmin(user);
  const table = (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>{reviewing ? <th><span className="sr-only">เลือก</span></th> : null}<th>เครื่อง</th><th>Serial</th><th>รหัส</th><th>ลูกค้า</th><th>สถานที่</th><th>สถานะ</th></tr>
        </thead>
        <tbody>
          {assets.map((asset) => (
            <tr key={asset.id}>
              {reviewing ? <td><input type="checkbox" name="id" value={asset.id} aria-label={`เลือก ${asset.serial}`} className="mt-1 size-4 accent-brand" /></td> : null}
              <td>
                <Link className="link font-medium" href={`/assets/${asset.id}`}>{machineName(asset)}</Link>
                <span className="note block">{typeLabel(asset.type)}</span>
              </td>
              <td>{asset.serial}</td>
              <td>{asset.tag ?? '-'}</td>
              <td>{asset.customer?.name ?? '-'}</td>
              <td>{asset.location?.name ?? '-'}</td>
              <td className="whitespace-nowrap">{ASSET_STATUS[asset.status as AssetStatus]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <PageHead title="ครุภัณฑ์" note={`${num(total)} เครื่อง`}>
        <Link className="btn btn-main" href="/assets/new">เพิ่มเครื่อง</Link>
        <Link className="btn" href="/assets/labels">พิมพ์ฉลาก QR</Link>
        {isAdmin(user) ? <Link className="btn" href="/assets/import">นำเข้า BRAdmin</Link> : null}
      </PageHead>
      <Search q={q} placeholder="รหัส Serial รุ่น ลูกค้า หรือสแกนฉลาก">
        <select name="type" defaultValue={type ?? ''} aria-label="ชนิด" className="input w-auto">
          <option value="">ทุกชนิด</option>
          {Object.entries(ASSET_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select name="status" defaultValue={status ?? ''} aria-label="สถานะ" className="input w-auto">
          <option value="">ใช้งานและรอตรวจ</option>
          {Object.entries(ASSET_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </Search>
      {assets.length === 0 ? <Empty>ไม่พบเครื่องที่ตรงกับที่ค้นหา</Empty> : reviewing ? (
        <TickForm action={acceptAssets}>
          <div className="flex flex-wrap gap-2"><Submit>รับเข้าทะเบียนที่เลือก</Submit><SelectAll>เลือกทั้งหน้านี้ {num(assets.length)}</SelectAll></div>
          {table}
        </TickForm>
      ) : table}
      <Pager path="/assets" params={{ q, type, status }} page={page} total={total} />
    </>
  );
}
