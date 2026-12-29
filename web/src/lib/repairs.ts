import type { Prisma } from '@prisma/client';

import { machineName } from './assets';
import { audit } from './audit';
import { today } from './dates';
import type { Tx } from './db';
import { UserError } from './errors';
import { notify } from './notifications';
import { isAdmin, type Actor } from './permissions';

export const STATUS = {
  REQUESTED: 'แจ้งใหม่',
  REPAIRING: 'กำลังซ่อม',
  WAIT_PRICE: 'รออนุมัติราคา',
  WAIT_PARTS: 'รออะไหล่',
  CLAIMING: 'ส่งเคลม',
  REVIEW: 'รอตรวจรับ',
  READY: 'พร้อมคืน',
  CLOSED: 'คืนแล้ว',
  REFUSED: 'ไม่รับแจ้ง',
} as const;
export type Status = keyof typeof STATUS;

export const WAITING = ['WAIT_PRICE', 'WAIT_PARTS', 'CLAIMING'] as const satisfies Status[];
/** Work is under way: parts can be taken and the result written. */
export const WORKING: Status[] = ['REPAIRING', ...WAITING];
export const ENDED: Status[] = ['CLOSED', 'REFUSED'];

export const WARRANTY = { EXPIRED: 'หมดประกัน', IN_WARRANTY: 'อยู่ในประกัน', VOID: 'ประกันขาด' } as const;
export const QUOTE = { CALL: 'แจ้งราคาก่อนซ่อม', QUOTE: 'ขอใบเสนอราคา', NONE: 'ซ่อมได้เลย' } as const;
export const PAYMENT = { CASH: 'เงินสด', TRANSFER: 'โอนเงิน', CREDIT: 'วางบิล', FREE: 'ไม่คิดเงิน' } as const;

export const jobNo = (id: number) => `R${String(id).padStart(5, '0')}`;

export const statusLabel = (job: { status: string; onSite: boolean }) =>
  job.status === 'CLOSED' && job.onSite ? 'จบงานแล้ว' : STATUS[job.status as Status];

type Job = Prisma.RepairJobGetPayload<object>;

/** Technicians work on their own jobs and on jobs nobody has taken. */
export const canWorkOn = (user: Pick<Actor, 'id' | 'role'>, job: { technicianId: number | null }) =>
  isAdmin(user) || job.technicianId === null || job.technicianId === user.id;

export type Step =
  | { step: 'accept'; dueDate: Date; onSite: boolean }
  | { step: 'refuse'; note: string }
  | { step: 'wait'; to: (typeof WAITING)[number]; note: string | null }
  | { step: 'resume'; note: string | null }
  | { step: 'submit'; result: string; warrantyDays: number | null }
  | { step: 'cancel'; note: string }
  | { step: 'approve'; note: string | null; payment: string | null }
  | { step: 'reject'; note: string }
  | { step: 'return'; returnedTo: string; payment: string; note: string | null }
  | { step: 'reopen'; note: string };
export type StepName = Step['step'];

/** Which statuses each step starts from, and who may do it. */
const RULES: Record<StepName, { from: Status[]; who: 'worker' | 'staff' | 'admin' }> = {
  accept: { from: ['REQUESTED'], who: 'worker' },
  refuse: { from: ['REQUESTED'], who: 'staff' },
  wait: { from: WORKING, who: 'worker' },
  resume: { from: [...WAITING], who: 'worker' },
  submit: { from: ['REPAIRING'], who: 'worker' },
  cancel: { from: WORKING, who: 'worker' },
  approve: { from: ['REVIEW'], who: 'admin' },
  reject: { from: ['REVIEW'], who: 'admin' },
  return: { from: ['READY'], who: 'staff' }, // whoever is at the counter
  reopen: { from: ENDED, who: 'admin' },
};

export function canStep(user: Pick<Actor, 'id' | 'role'>, job: Pick<Job, 'status' | 'technicianId'>, step: StepName) {
  const rule = RULES[step];
  return rule.from.includes(job.status as Status)
    && (rule.who === 'staff' || (rule.who === 'admin' ? isAdmin(user) : canWorkOn(user, job)));
}

function changesFor(step: Step, job: Job, user: Actor, now: Date): { status: Status; data: Prisma.RepairJobUncheckedUpdateInput } {
  const mine = job.technicianId ?? (isAdmin(user) ? null : user.id);
  const close = { openFor: null, closedAt: now };
  switch (step.step) {
    case 'accept': return { status: 'REPAIRING', data: { dueDate: step.dueDate, onSite: step.onSite, technicianId: mine } };
    case 'refuse': return { status: 'REFUSED', data: close };
    case 'wait': return { status: step.to, data: { technicianId: mine } };
    case 'resume': return { status: 'REPAIRING', data: { technicianId: mine } };
    case 'submit': return {
      status: 'REVIEW',
      data: { result: step.result, warrantyDays: step.warrantyDays, outcome: 'FIXED', technicianId: mine },
    };
    // A machine at the customer's place needs no handing back.
    case 'cancel': return {
      status: job.onSite ? 'CLOSED' : 'READY',
      data: { outcome: 'CANCELLED', warrantyDays: null, technicianId: mine, ...(job.onSite ? { ...close, payment: 'FREE' } : {}) },
    };
    case 'approve': return {
      status: job.onSite ? 'CLOSED' : 'READY',
      data: { reviewedById: user.id, reviewedAt: now, ...(job.onSite ? { ...close, payment: step.payment ?? 'FREE' } : {}) },
    };
    case 'reject': return { status: 'REPAIRING', data: { outcome: null } };
    case 'return': return {
      status: 'CLOSED', data: { returnedTo: step.returnedTo, payment: step.payment, returnNote: step.note, ...close },
    };
    case 'reopen': return {
      status: 'REPAIRING',
      data: { openFor: job.assetId, closedAt: null, outcome: null, reviewedById: null, reviewedAt: null, dueDate: job.dueDate ?? today() },
    };
  }
}

/** Moves a job one step. The update only matches the status that was read, so one of two clicks wins. */
export async function takeStep(tx: Tx, user: Actor, id: number, step: Step, now = new Date()) {
  const job = await tx.repairJob.findUnique({ where: { id } });
  if (!job) throw new UserError('ไม่พบงานซ่อมนี้');
  const rule = RULES[step.step];
  if (rule.who === 'admin' && !isAdmin(user)) throw new UserError('เฉพาะผู้ดูแลทำขั้นนี้ได้');
  if (!rule.from.includes(job.status as Status)) throw new UserError(`งานนี้อยู่ในสถานะ "${statusLabel(job)}" ทำขั้นนี้ไม่ได้`);
  if (rule.who === 'worker' && !canWorkOn(user, job)) throw new UserError('งานนี้เป็นของช่างคนอื่น');

  const { status, data } = changesFor(step, job, user, now);
  if (step.step === 'reopen' && (await tx.repairJob.count({ where: { openFor: job.assetId } })) > 0) {
    throw new UserError('เครื่องนี้มีงานซ่อมอื่นที่ยังไม่จบ');
  }
  const { count } = await tx.repairJob.updateMany({
    where: { id, status: job.status, technicianId: job.technicianId }, data: { ...data, status },
  });
  if (count === 0) throw new UserError('มีคนเปลี่ยนงานนี้ไปก่อนแล้ว เปิดหน้านี้ใหม่เพื่อดูล่าสุด');

  const note = 'note' in step ? step.note : null;
  await tx.repairEvent.create({ data: { repairId: id, kind: 'STATUS', status, note, userId: user.id } });
  await audit(tx, user.id, 'repair', id, STEP_NAMES[step.step], { status: job.status }, { status });
  if (status === 'REVIEW') {
    const asset = await tx.asset.findUniqueOrThrow({ where: { id: job.assetId } });
    await notify(tx, `review:${id}:${now.getTime()}`, `งานรอตรวจรับ ${jobNo(id)}\n${machineName(asset)} ${asset.serial}\nช่าง ${user.name}`, `/repairs/${id}`);
  }
}

export const STEP_NAMES: Record<StepName, string> = {
  accept: 'รับงาน', refuse: 'ไม่รับแจ้ง', wait: 'พักงาน', resume: 'ซ่อมต่อ', submit: 'ส่งตรวจ', cancel: 'ยกเลิกซ่อม',
  approve: 'อนุมัติงาน', reject: 'ตีกลับ', return: 'คืนเครื่อง', reopen: 'เปิดงานใหม่',
};

export type NewRepair = Omit<Prisma.RepairJobUncheckedCreateInput, 'id' | 'openFor' | 'status'>;

/** One open job per machine: the unique `openFor` refuses a second one even when two arrive together. */
export async function openRepair(tx: Tx, status: 'REQUESTED' | 'REPAIRING', data: NewRepair) {
  const asset = await tx.asset.findUnique({ where: { id: data.assetId } });
  if (!asset || asset.status === 'REJECTED' || asset.status === 'RETIRED') throw new UserError('เครื่องนี้ไม่อยู่ในทะเบียนที่ใช้งาน');
  const open = await tx.repairJob.findUnique({ where: { openFor: data.assetId } });
  if (open) throw new UserError(`เครื่องนี้มีงานซ่อม ${jobNo(open.id)} ที่ยังไม่จบ`);
  const job = await tx.repairJob.create({ data: { ...data, status, openFor: data.assetId } });
  await tx.repairEvent.create({ data: { repairId: job.id, kind: 'STATUS', status, userId: data.openedById ?? null } });
  await audit(tx, data.openedById ?? null, 'repair', job.id, status === 'REQUESTED' ? 'ลูกค้าแจ้งซ่อม' : 'เปิดงานซ่อม');
  return { job, asset };
}

/** The last day a finished repair is covered, or null. */
export const warrantyEnd = (job: { closedAt: Date | null; warrantyDays: number | null }) =>
  job.closedAt && job.warrantyDays ? new Date(job.closedAt.getTime() + job.warrantyDays * 86_400_000) : null;

/** The queues on the home page and the filters of the job list. */
export function queues(userId: number) {
  return {
    new: { label: 'แจ้งใหม่', where: { status: 'REQUESTED' } },
    free: { label: 'ยังไม่มีช่าง', where: { technicianId: null, status: { in: WORKING } } },
    mine: { label: 'งานของฉัน', where: { technicianId: userId, status: { in: WORKING } } },
    review: { label: 'รอตรวจรับ', where: { status: 'REVIEW' } },
    late: { label: 'เลยกำหนด', where: { status: { in: [...WORKING, 'REVIEW'] }, dueDate: { lt: today() } } },
    ready: { label: 'พร้อมคืน', where: { status: 'READY' } },
  } satisfies Record<string, { label: string; where: Prisma.RepairJobWhereInput }>;
}

/** Job number (12, R00012), customer, phone, machine or symptom. */
export function searchRepairs(q: string): Prisma.RepairJobWhereInput {
  const contains = { contains: q };
  const number = Number(/^r?(\d{1,9})$/i.exec(q)?.[1]);
  return {
    OR: [
      ...(number > 0 ? [{ id: number }] : []),
      { contactName: contains }, { contactPhone: contains }, { symptom: contains }, { customer: { name: contains } },
      { asset: { OR: [{ serial: contains }, { tag: contains }, { model: contains }] } },
    ],
  };
}
