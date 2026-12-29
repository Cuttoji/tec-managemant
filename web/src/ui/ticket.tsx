import type { Prisma } from '@prisma/client';
import Link from 'next/link';

import { machineName } from '@/lib/assets';
import { DAY, showDay, today } from '@/lib/dates';
import { ENDED, jobNo, type Status } from '@/lib/repairs';

import { StatusMark } from './parts';

export const TICKET = {
  asset: { select: { type: true, brand: true, model: true, serial: true, tag: true } },
  customer: { select: { name: true } },
  technician: { select: { name: true } },
} satisfies Prisma.RepairJobInclude;

type Job = Prisma.RepairJobGetPayload<{ include: typeof TICKET }>;

/** Days past the agreed date, for jobs still in the shop's hands. */
export function daysLate(job: { status: string; dueDate: Date | null }) {
  if (!job.dueDate || job.status === 'READY' || ENDED.includes(job.status as Status)) return 0;
  return Math.max(0, Math.round((today().getTime() - job.dueDate.getTime()) / DAY));
}

export function Ticket({ job }: { job: Job }) {
  const late = daysLate(job);
  return (
    <Link href={`/repairs/${job.id}`} className="ticket">
      <span className="ticket-stub">
        <span className="block text-lg font-bold tabular-nums">{jobNo(job.id)}</span>
        <span className={`block text-sm ${late > 0 ? 'font-semibold text-danger' : 'text-faint'}`}>
          {late > 0 ? `เลยมา ${late} วัน` : job.dueDate ? `นัด ${showDay(job.dueDate)}` : 'ยังไม่นัดวัน'}
        </span>
      </span>
      <span className="min-w-0 flex-1 p-3">
        <span className="flex flex-wrap items-baseline justify-between gap-x-4">
          <span className="font-semibold">{machineName(job.asset)}</span>
          <StatusMark job={job} className="text-sm" />
        </span>
        <span className="line-clamp-2">{job.symptom}</span>
        <span className="note flex flex-wrap gap-x-4">
          <span>{job.customer?.name ?? job.contactName}</span>
          <span>{job.asset.serial}</span>
          <span>{job.technician ? `ช่าง ${job.technician.name}` : 'ยังไม่มีช่าง'}</span>
        </span>
      </span>
    </Link>
  );
}
