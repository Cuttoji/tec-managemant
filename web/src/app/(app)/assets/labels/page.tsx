import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';

import { IN_USE, machineName, searchAssets } from '@/lib/assets';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { num } from '@/lib/format';
import { idFrom, param, type SearchParams } from '@/lib/urls';
import { COMPANY } from '@/ui/company';
import { PrintButton } from '@/ui/form';
import { Empty, PageHead, Search } from '@/ui/parts';
import { Qr } from '@/ui/qr';
import { SelectAll } from '@/ui/select-all';

export const metadata: Metadata = { title: 'พิมพ์ฉลาก QR' };

const MAX = 300;

export default async function LabelsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireUser();
  const query = await searchParams;
  const ids = [query.id ?? []].flat().map(idFrom).filter(Boolean).slice(0, MAX);

  if (ids.length === 0) {
    const q = param(query.q);
    const assets = await db.asset.findMany({
      where: { AND: [IN_USE, q ? searchAssets(q) : {}] }, take: MAX, orderBy: { id: 'desc' },
      include: { customer: { select: { name: true } } },
    });
    return (
      <>
        <PageHead title="พิมพ์ฉลาก QR" note="เลือกเครื่อง แล้วพิมพ์ลงกระดาษ A4 ตัดติดที่เครื่อง" />
        <Search q={q} placeholder="รหัส Serial รุ่น หรือลูกค้า" />
        {assets.length === 0 ? <Empty>ไม่พบเครื่องที่ตรงกับที่ค้นหา</Empty> : (
          <form className="space-y-3">
            <div className="flex gap-2">
              <button className="btn btn-main">ดูฉลากที่เลือก</button>
              <SelectAll>เลือกทั้งหมด {num(assets.length)}</SelectAll>
            </div>
            <ul className="panel grid gap-x-6 sm:grid-cols-2">
              {assets.map((asset) => (
                <li key={asset.id}>
                  <label className="flex items-start gap-2 py-1.5">
                    <input type="checkbox" name="id" value={asset.id} className="mt-1 size-4 accent-brand" />
                    <span>{machineName(asset)} <span className="note block">{[asset.serial, asset.customer?.name].filter(Boolean).join(', ')}</span></span>
                  </label>
                </li>
              ))}
            </ul>
          </form>
        )}
      </>
    );
  }

  const assets = await db.asset.findMany({ where: { AND: [{ id: { in: ids } }, IN_USE] }, orderBy: { id: 'asc' } });
  const appUrl = process.env.APP_URL?.replace(/\/$/, '');
  const base = appUrl || `http://${(await headers()).get('host')}`;
  return (
    <>
      <PageHead title={<span className="print:hidden">ฉลาก QR {num(assets.length)} เครื่อง</span>}>
        <Link className="btn" href="/assets/labels">เลือกเครื่องใหม่</Link>
        <PrintButton />
      </PageHead>
      {appUrl?.startsWith('https://') ? null : (
        <p className="warn no-print mb-4">
          ลูกค้ายังสแกนฉลากนี้ไม่ได้ เพราะยังไม่ได้ตั้งที่อยู่เว็บที่เปิดจากอินเทอร์เน็ต (APP_URL) ฉลากตอนนี้ใช้ <b>{base}</b> ตั้งที่อยู่จริงก่อนพิมพ์
        </p>
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-0">
        {assets.map((asset) => (
          <article key={asset.id} className="flex h-[34mm] break-inside-avoid items-center gap-2.5 overflow-hidden border border-dashed bg-paper p-2">
            <Qr value={`${base}/s/${asset.publicCode}`} size={104} level="M" className="shrink-0" />
            <div className="min-w-0 text-xs leading-snug">
              <p className="text-sm font-bold">สแกนแจ้งซ่อม</p>
              <p className="line-clamp-2 font-medium">{machineName(asset)}</p>
              <p className="break-all">{asset.serial}</p>
              {asset.tag ? <p className="truncate">{asset.tag}</p> : null}
              <p className="mt-0.5">ระยอง โอเอ {COMPANY.phone}</p>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
