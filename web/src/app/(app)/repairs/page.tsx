import type { Prisma } from '@prisma/client';
import type { Metadata } from 'next';
import Link from 'next/link';

import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { ENDED, queues, searchRepairs } from '@/lib/repairs';
import { oneOf, pageFrom, param, type SearchParams } from '@/lib/urls';
import { Empty, PAGE_SIZE, PageHead, Pager, Search, Tabs } from '@/ui/parts';
import { TICKET, Ticket } from '@/ui/ticket';

export const metadata: Metadata = { title: 'งานซ่อม' };

export default async function RepairsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const query = await searchParams;
  const q = param(query.q);
  const page = pageFrom(query.page);
  const views: Record<string, { label: string; where: Prisma.RepairJobWhereInput }> = {
    open: { label: 'ยังไม่จบ', where: { status: { notIn: ENDED } } },
    ...queues(user.id),
    all: { label: 'ทั้งหมด', where: {} },
  };
  // A search looks through every job, whatever tab was open.
  const view = q ? 'all' : oneOf(query.view, views) ?? 'open';
  const where: Prisma.RepairJobWhereInput = q ? searchRepairs(q) : views[view].where;
  const newestFirst = view === 'all';
  const [jobs, total, counts] = await Promise.all([
    db.repairJob.findMany({
      where, include: TICKET, take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE,
      orderBy: newestFirst ? { id: 'desc' } : [{ dueDate: 'asc' }, { id: 'asc' }],
    }),
    db.repairJob.count({ where }),
    Promise.all(Object.entries(views).map(async ([key, { where }]) => [key, key === 'all' ? undefined : await db.repairJob.count({ where })] as const)),
  ]);
  const countOf = Object.fromEntries(counts);

  return (
    <>
      <PageHead title="งานซ่อม"><Link className="btn btn-main" href="/repairs/new">เปิดงานซ่อม</Link></PageHead>
      <Search q={q} placeholder="เลขงาน ชื่อ เบอร์โทร Serial หรืออาการ" />
      <Tabs current={view} items={Object.entries(views).map(([key, { label }]) => ({ key, label, count: countOf[key], href: `/repairs?view=${key}` }))} />
      {jobs.length === 0 ? <Empty>{q ? 'ไม่พบงานที่ตรงกับที่ค้นหา' : 'ไม่มีงานในกลุ่มนี้'}</Empty>
        : <div className="space-y-2">{jobs.map((job) => <Ticket key={job.id} job={job} />)}</div>}
      <Pager path="/repairs" params={{ q, view }} page={page} total={total} />
    </>
  );
}
