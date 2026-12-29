import 'server-only';

import { parseMonth, thaiDay, thisMonth, type Month } from './dates';
import { db } from './db';
import { param } from './urls';

export interface Range { from: Month; to: Month; keys: string[] }

const shift = (key: string, by: number) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};

/** The months asked for, at most 24. Without a valid choice: the last six. */
export function rangeFrom(from: string | string[] | undefined, to: string | string[] | undefined): Range {
  const last = parseMonth(param(to)) ?? parseMonth(thisMonth())!;
  let first = parseMonth(param(from)) ?? parseMonth(shift(last.key, -5))!;
  if (first.key > last.key) first = last;
  if (first.key < shift(last.key, -23)) first = parseMonth(shift(last.key, -23))!;
  const keys = [first.key];
  while (keys.at(-1)! < last.key) keys.push(shift(keys.at(-1)!, 1));
  return { from: first, to: last, keys };
}

const inRange = ({ from, to }: Range) => ({ gte: from.start, lt: to.end });
const machine = { select: { id: true, type: true, brand: true, model: true, serial: true, tag: true, customer: { select: { name: true } } } } as const;

export const repairsIn = (range: Range) => db.repairJob.findMany({
  where: { receivedAt: inRange(range), status: { not: 'REFUSED' } }, orderBy: { id: 'asc' },
  include: { asset: machine, customer: { select: { name: true } }, technician: { select: { name: true } }, items: true },
});

export function summarize(jobs: Pick<Awaited<ReturnType<typeof repairsIn>>[number], 'receivedAt' | 'closedAt' | 'outcome' | 'asset'>[], range: Range) {
  const byMonth = new Map(range.keys.map((key) => [key, 0]));
  const byMachine = new Map<number, { asset: (typeof jobs)[number]['asset']; count: number; lastAt: Date }>();
  for (const job of jobs) {
    const key = thaiDay(job.receivedAt).slice(0, 7);
    byMonth.set(key, (byMonth.get(key) ?? 0) + 1);
    const row = byMachine.get(job.asset.id) ?? { asset: job.asset, count: 0, lastAt: job.receivedAt };
    row.count += 1;
    if (job.receivedAt > row.lastAt) row.lastAt = job.receivedAt;
    byMachine.set(job.asset.id, row);
  }
  const closed = jobs.filter((j) => j.closedAt);
  const days = closed.reduce((sum, j) => sum + (j.closedAt!.getTime() - j.receivedAt.getTime()) / 86_400_000, 0);
  return {
    total: jobs.length, open: jobs.length - closed.length,
    fixed: closed.filter((j) => j.outcome === 'FIXED').length, cancelled: closed.filter((j) => j.outcome === 'CANCELLED').length,
    averageDays: closed.length > 0 ? days / closed.length : null,
    byMonth: [...byMonth], byMachine: [...byMachine.values()].sort((a, b) => b.count - a.count || a.asset.id - b.asset.id),
  };
}

/** Parts each machine used up, returns taken off, most first. */
export async function partsUsed(range: Range) {
  const moves = await db.stockMovement.findMany({
    where: { repairId: { not: null }, createdAt: inRange(range) },
    select: { qty: true, cost: true, createdAt: true, part: true, repair: { select: { asset: machine } } },
  });
  const rows = new Map<string, { asset: NonNullable<(typeof moves)[number]['repair']>['asset']; part: (typeof moves)[number]['part']; qty: number; lastAt: Date }>();
  for (const { repair, part, qty, createdAt } of moves) {
    if (!repair) continue;
    const key = `${repair.asset.id}-${part.id}`;
    const row = rows.get(key) ?? { asset: repair.asset, part, qty: 0, lastAt: createdAt };
    row.qty -= qty; // parts taken for a job are stored as a negative number
    if (createdAt > row.lastAt) row.lastAt = createdAt;
    rows.set(key, row);
  }
  return [...rows.values()].filter((row) => row.qty > 0).sort((a, b) => b.qty - a.qty);
}
