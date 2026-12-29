import type { Metadata } from 'next';

import { requireUser } from '@/lib/auth';
import { showTime, thaiDay } from '@/lib/dates';
import { db } from '@/lib/db';
import { num } from '@/lib/format';
import { PageHead } from '@/ui/parts';

import { ImportForm } from './import-form';

export const metadata: Metadata = { title: 'นำเข้า BRAdmin' };

export default async function ImportPage() {
  await requireUser('admin');
  const imports = await db.importLog.findMany({ orderBy: { id: 'desc' }, take: 10, include: { user: { select: { name: true } } } });
  return (
    <>
      <PageHead title="นำเข้า BRAdmin" note="จับคู่ด้วย Serial Number เครื่องที่ไม่มีในทะเบียนจะเพิ่มให้และรอตรวจสอบ" />
      <ImportForm today={thaiDay()} />
      {imports.length > 0 ? (
        <section className="mt-8">
          <h2 className="mb-2">ไฟล์ที่เคยนำเข้า</h2>
          <ul className="panel divide-y">
            {imports.map((row) => (
              <li key={row.id} className="flex flex-wrap justify-between gap-x-6 py-2">
                <span>{row.filename}</span>
                <span className="note">{showTime(row.createdAt)} {row.user?.name} เพิ่มใหม่ {num(row.created)} เครื่อง</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
