import 'server-only';

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

import { showDay, THAI_OFFSET, thaiDay, today } from './dates';
import { db } from './db';
import { notify } from './notifications';
import { WORKING, jobNo } from './repairs';

export const lineReady = () => Boolean(process.env.LINE_CHANNEL_TOKEN && process.env.LINE_CHANNEL_SECRET);

const MAX_ATTEMPTS = 24;
const api = () => process.env.LINE_API_URL || 'https://api.line.me';

/** LINE signs the exact bytes it sent, so this must see the body before it is parsed. */
export function validSignature(body: string, signature: string | null): boolean {
  const secret = process.env.LINE_CHANNEL_SECRET;
  if (!secret || !signature) return false;
  const expected = createHmac('sha256', secret).update(body).digest();
  const given = Buffer.from(signature, 'base64');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** The same message to the same group always has the same key, so LINE drops a repeat (for 24 hours). */
function retryKey(id: number, groupId: string) {
  const h = createHash('sha256').update(`${id}:${groupId}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

async function push(groupId: string, id: number, text: string) {
  const response = await fetch(`${api()}/v2/bot/message/push`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.LINE_CHANNEL_TOKEN}`,
      'X-Line-Retry-Key': retryKey(id, groupId),
    },
    body: JSON.stringify({ to: groupId, messages: [{ type: 'text', text }] }),
    signal: AbortSignal.timeout(10_000),
  });
  // 409: LINE already accepted this message on an earlier try.
  if (!response.ok && response.status !== 409) {
    throw new Error(`LINE ตอบ ${response.status}: ${(await response.text()).slice(0, 300)}`);
  }
}

/** Sends every waiting message. One that fails stays queued for the next round. */
export async function sendPending() {
  if (!lineReady()) return;
  const groups = await db.lineGroup.findMany({ where: { isActive: true } });
  if (groups.length === 0) return;
  // Older messages are no longer news, and LINE stops recognising a repeat after 24 hours.
  const waiting = await db.notification.findMany({
    where: { sentAt: null, attempts: { lt: MAX_ATTEMPTS }, createdAt: { gte: new Date(Date.now() - 23 * 3_600_000) } },
    orderBy: { id: 'asc' }, take: 50,
  });
  for (const message of waiting) {
    try {
      for (const group of groups) await push(group.id, message.id, message.text);
      await db.notification.update({ where: { id: message.id }, data: { sentAt: new Date(), lastError: null } });
    } catch (error) {
      await db.notification.update({
        where: { id: message.id },
        data: { attempts: { increment: 1 }, lastError: error instanceof Error ? error.message : String(error) },
      });
    }
  }
}

/** Once a day after 8:00 Thai time: the jobs past their date. */
export async function queueLateJobs(now = new Date()) {
  if (new Date(now.getTime() + THAI_OFFSET).getUTCHours() < 8) return;
  const jobs = await db.repairJob.findMany({
    where: { status: { in: [...WORKING, 'REVIEW'] }, dueDate: { lt: today() } },
    orderBy: { dueDate: 'asc' }, include: { technician: { select: { name: true } } },
  });
  if (jobs.length === 0) return;
  const lines = jobs.slice(0, 20).map((j) => `${jobNo(j.id)} นัด ${showDay(j.dueDate)} ${j.technician?.name ?? 'ยังไม่มีช่าง'}`);
  const more = jobs.length > 20 ? [`และอีก ${jobs.length - 20} งาน`] : [];
  await notify(db, `late:${thaiDay(now)}`, [`งานเลยกำหนด ${jobs.length} งาน`, ...lines, ...more].join('\n'), '/repairs?view=late');
}
