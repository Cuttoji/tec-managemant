import Link from 'next/link';

import { requireUser } from '@/lib/auth';
import { parseMonth, showDay, thisMonth, today } from '@/lib/dates';
import { db } from '@/lib/db';
import { num } from '@/lib/format';
import { isAdmin } from '@/lib/permissions';
import { queues } from '@/lib/repairs';
import { lowStock } from '@/lib/stock';
import { Empty, PageHead } from '@/ui/parts';
import { TICKET, Ticket } from '@/ui/ticket';

const SHOWN = 5;

export default async function HomePage() {
  const user = await requireUser();
  const admin = isAdmin(user);
  const all = queues(user.id);
  const order = admin ? (['new', 'review', 'free', 'late', 'ready', 'mine'] as const) : (['mine', 'new', 'free', 'late', 'ready'] as const);
  const month = parseMonth(thisMonth())!;

  const [sections, low, unread, pending] = await Promise.all([
    Promise.all(order.map(async (key) => {
      const [jobs, total] = await Promise.all([
        db.repairJob.findMany({ where: all[key].where, include: TICKET, orderBy: [{ dueDate: 'asc' }, { id: 'asc' }], take: SHOWN }),
        db.repairJob.count({ where: all[key].where }),
      ]);
      return { key, label: all[key].label, jobs, total };
    })),
    lowStock(db),
    db.asset.count({ where: { type: 'PRINTER', status: 'ACTIVE', contractId: { not: null }, readings: { none: { readAt: { gte: month.start } } } } }),
    admin ? db.asset.count({ where: { status: 'PENDING' } }) : 0,
  ]);
  const busy = sections.filter((s) => s.total > 0);

  return (
    <>
      <PageHead title={`สวัสดี ${user.name}`} note={showDay(today(), 'long')}>
        <Link className="btn btn-main" href="/repairs/new">เปิดงานซ่อม</Link>
      </PageHead>

      {low.length + unread + pending > 0 ? (
        <ul className="warn mb-6 space-y-1">
          {low.length > 0 ? (
            <li>
              <Link className="link" href="/stock">อะไหล่ใกล้หมด {num(low.length)} รายการ</Link>: {low.slice(0, 4).map((p) => `${p.name} เหลือ ${num(p.qty)}`).join(', ')}
            </li>
          ) : null}
          {unread > 0 ? <li><Link className="link" href="/meters">เครื่องเช่ายังไม่จดมิเตอร์เดือนนี้ {num(unread)} เครื่อง</Link></li> : null}
          {pending > 0 ? <li><Link className="link" href="/assets?status=PENDING">ครุภัณฑ์รอตรวจสอบ {num(pending)} เครื่อง</Link></li> : null}
        </ul>
      ) : null}

      {busy.length === 0 ? <Empty>ไม่มีงานที่ต้องทำตอนนี้ กด “เปิดงานซ่อม” เมื่อมีเครื่องเข้ามา</Empty> : null}
      <div className="space-y-8">
        {busy.map((section) => (
          <section key={section.key} aria-labelledby={`queue-${section.key}`}>
            <div className="mb-2 flex items-baseline justify-between gap-4">
              <h2 id={`queue-${section.key}`}>{section.label} <span className="font-normal text-faint tabular-nums">{num(section.total)}</span></h2>
              {section.total > SHOWN ? <Link className="link text-sm" href={`/repairs?view=${section.key}`}>ดูทั้งหมด</Link> : null}
            </div>
            <div className="space-y-2">{section.jobs.map((job) => <Ticket key={job.id} job={job} />)}</div>
          </section>
        ))}
      </div>
    </>
  );
}
