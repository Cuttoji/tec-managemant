/** Repairs, the customer's page and LINE, against a real database so locks and unique rules are tested too. */
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const world = vi.hoisted(() => ({ user: null as unknown, ip: '' }));
vi.mock('@/lib/auth', () => ({ getUser: async () => world.user }));
vi.mock('next/cache', () => ({ refresh: () => {} }));
vi.mock('next/navigation', () => ({ redirect: (to: string) => { throw new Error(`redirect ${to}`); } }));
vi.mock('next/server', () => ({ after: () => {} }));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-forwarded-for': `9.9.9.9, ${world.ip}` }) }));
vi.mock('@/ui/company', () => ({ COMPANY: { phone: '038' } }));

import { createAsset, setAssetStatus } from '@/app/(app)/assets/actions';
import { assignRepair, createRepair, saveItems } from '@/app/(app)/repairs/actions';
import { POST as webhook } from '@/app/api/line/webhook/route';
import { requestRepair } from '@/app/s/[code]/actions';
import { newCode } from '@/lib/codes';
import { thaiDay } from '@/lib/dates';
import { db } from '@/lib/db';
import { queueLateJobs, sendPending } from '@/lib/line';

import { form, intake, job, machine, next, opened, person, step } from './world';

const as = (user: unknown) => { world.user = user; };

describe.skipIf(!process.env.TEST_DATABASE_URL)('repairs in the database', () => {
  let admin: Awaited<ReturnType<typeof person>>;
  let tech: typeof admin;
  let other: typeof admin;
  beforeEach(async () => {
    [admin, tech, other] = [await person('ADMIN'), await person('TECHNICIAN'), await person('TECHNICIAN')];
    world.ip = `10.0.0.${next()}`;
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it('goes from intake to hand-back, with one rejection on the way', async () => {
    as(tech);
    const id = await opened(createRepair(intake((await machine()).id, { technicianId: tech.id })));
    expect(await step(id, 'submit', { result: 'เปลี่ยนลูกยาง', warrantyDays: 30 })).toEqual({ message: 'บันทึกแล้ว' });
    expect((await step(id, 'approve')).error).toContain('ผู้ดูแล');
    expect(await db.notification.count({ where: { key: { startsWith: `review:${id}:` } } })).toBe(1);

    as(admin);
    expect((await step(id, 'reject')).fields).toHaveProperty('note');
    await step(id, 'reject', { note: 'ยังมีเสียงดัง' });
    expect(await job(id)).toMatchObject({ status: 'REPAIRING', result: 'เปลี่ยนลูกยาง' });

    as(tech);
    await step(id, 'submit', { result: 'เปลี่ยนเฟือง', warrantyDays: 30 });
    as(admin);
    await step(id, 'approve');
    expect(await job(id)).toMatchObject({ status: 'READY', reviewedById: admin.id });
    as(tech);
    await step(id, 'return', { returnedTo: 'สมหญิง', payment: 'CASH' });
    expect(await job(id)).toMatchObject({ status: 'CLOSED', openFor: null, returnedTo: 'สมหญิง', payment: 'CASH' });
    expect((await step(id, 'reopen', { note: 'x' })).error).toContain('ผู้ดูแล');
    expect(await db.repairEvent.count({ where: { repairId: id } })).toBe(6);
  });

  it('closes an on-site job when the admin approves it', async () => {
    as(admin);
    const id = await opened(createRepair(intake((await machine()).id, { onSite: 'on' })));
    await step(id, 'submit', { result: 'ok' });
    await step(id, 'approve', { payment: 'CREDIT' });
    expect(await job(id)).toMatchObject({ status: 'CLOSED', openFor: null, payment: 'CREDIT' });
  });

  it('refuses steps out of order', async () => {
    as(admin);
    const id = await opened(createRepair(intake((await machine()).id)));
    expect((await step(id, 'approve')).error).toContain('ทำขั้นนี้ไม่ได้');
    expect((await step(id, 'return', { returnedTo: 'x', payment: 'CASH' })).error).toContain('ทำขั้นนี้ไม่ได้');
    expect((await step(id, 'resume')).error).toContain('ทำขั้นนี้ไม่ได้');
    expect((await step(id, 'reopen', { note: 'x' })).error).toContain('ทำขั้นนี้ไม่ได้');
    expect((await job(id)).status).toBe('REPAIRING');
  });

  it('lets one of two people win', async () => {
    const [a, b] = [await machine(), await machine()];
    as(admin);
    const both = await Promise.allSettled([createRepair(intake(a.id)), createRepair(intake(a.id))]);
    expect(both.filter((r) => r.status === 'rejected')).toHaveLength(1); // only one opened its page
    expect(await db.repairJob.count({ where: { assetId: a.id } })).toBe(1);

    const id = await opened(createRepair(intake(b.id)));
    const results = await Promise.all([step(id, 'submit', { result: '1' }), step(id, 'cancel', { note: '2' })]);
    expect(results.filter((r) => r.error)).toHaveLength(1);
    expect(await db.repairEvent.count({ where: { repairId: id } })).toBe(2);
  });

  it('keeps technicians to their own work', async () => {
    const asset = await machine();
    as(tech);
    expect((await createRepair(intake(asset.id, { technicianId: other.id }))).error).toContain('ผู้ดูแล');
    const id = await opened(createRepair(intake(asset.id)));
    expect(await assignRepair(form({ id, technicianId: tech.id }))).toEqual({ message: 'รับงานแล้ว' });
    as(other);
    expect((await assignRepair(form({ id, technicianId: other.id }))).error).toBe('งานนี้เป็นของช่างคนอื่น');
    expect((await step(id, 'cancel', { note: 'x' })).error).toBe('งานนี้เป็นของช่างคนอื่น');
    expect((await saveItems(form({ id, items: [] }))).error).toBe('งานนี้เป็นของช่างคนอื่น');
    as(null);
    expect((await step(id, 'cancel', { note: 'x' })).error).toContain('เข้าสู่ระบบ');
  });

  it('makes a technician’s machine wait for an admin, usable meanwhile', async () => {
    const serial = `N${next()}`;
    as(tech);
    const id = await opened(createAsset(form({ type: 'PRINTER', serial })));
    expect(await db.asset.findUnique({ where: { id } })).toMatchObject({ status: 'PENDING', addedById: tech.id });
    expect((await setAssetStatus(form({ id, status: 'ACTIVE' }))).error).toContain('สิทธิ์');
    const jobId = await opened(createRepair(intake(id)));
    as(admin);
    expect((await setAssetStatus(form({ id, status: 'REJECTED' }))).error).toContain('ยังไม่จบ');
    expect((await createAsset(form({ type: 'PRINTER', serial }))).fields).toHaveProperty('serial');
    await step(jobId, 'cancel', { note: 'x' });
    await step(jobId, 'return', { returnedTo: 'x', payment: 'FREE' });
    expect(await setAssetStatus(form({ id, status: 'REJECTED' }))).toEqual({ message: 'บันทึกแล้ว' });
    expect((await createRepair(intake(id))).error).toContain('ไม่อยู่ในทะเบียน');
  });

  describe('the customer’s page', () => {
    const ask = (code: string, extra = {}) =>
      requestRepair(form({ code, contactName: 'ลูกค้า', contactPhone: '081-234-5678', symptom: 'พิมพ์ไม่ออก', ...extra }));

    it('opens one job, tells staff once and gives nothing private back', async () => {
      const asset = await machine();
      expect(await ask(asset.publicCode)).toEqual({ message: 'แจ้งซ่อมแล้ว' });
      const created = await db.repairJob.findFirstOrThrow({ where: { assetId: asset.id }, include: { events: true } });
      expect(created).toMatchObject({ status: 'REQUESTED', openedById: null, dueDate: null, events: [{ status: 'REQUESTED', userId: null }] });
      expect(await db.notification.count({ where: { key: `new:${created.id}` } })).toBe(1);
      expect(await ask(asset.publicCode)).toEqual({ error: 'เครื่องนี้แจ้งซ่อมไว้แล้ว' });

      as(tech);
      await step(created.id, 'accept', { dueDate: thaiDay(), onSite: 'on' });
      expect(await job(created.id)).toMatchObject({ status: 'REPAIRING', technicianId: tech.id, onSite: true });
    });

    it('refuses bad input, unknown labels, programs and too many tries', async () => {
      const asset = await machine();
      expect((await ask(asset.publicCode, { contactPhone: '123' })).fields).toHaveProperty('contactPhone');
      expect((await ask(newCode())).error).toContain('ฉลาก');
      expect((await ask((await machine({ status: 'RETIRED' })).publicCode)).error).toContain('ฉลาก');
      const fake = new File(['<svg/>'], 'a.jpg', { type: 'image/jpeg' });
      expect((await ask(asset.publicCode, { photo: fake })).fields).toHaveProperty('photo');
      await ask(asset.publicCode, { website: 'http://spam' });
      expect(await db.repairJob.count({ where: { assetId: asset.id } })).toBe(0);
      for (let i = 0; i < 10; i++) await ask(newCode());
      expect((await ask(asset.publicCode)).error).toContain('บ่อยเกินไป');
    });
  });

  describe('LINE', () => {
    let line: Server | undefined;
    const clear = async () => { await db.lineGroup.deleteMany(); await db.notification.deleteMany(); };
    beforeEach(clear);
    afterEach(async () => { line?.close(); await clear(); });

    it('keeps messages while LINE is down and sends each one once', async () => {
      const calls: { key: unknown; to: string }[] = [];
      let status = 500;
      line = createServer((request, response) => {
        let body = '';
        request.on('data', (chunk) => { body += chunk; }).on('end', () => {
          calls.push({ key: request.headers['x-line-retry-key'], to: JSON.parse(body).to });
          response.writeHead(status).end('{}');
        });
      });
      await new Promise<void>((done) => { line!.listen(0, '127.0.0.1', done); });
      vi.stubEnv('LINE_API_URL', `http://127.0.0.1:${(line.address() as AddressInfo).port}`);
      vi.stubEnv('LINE_CHANNEL_TOKEN', 't');
      vi.stubEnv('LINE_CHANNEL_SECRET', 's');
      await db.lineGroup.createMany({ data: [{ id: 'G1', isActive: true }, { id: 'G2', isActive: false }] });

      const { publicCode } = await machine();
      const asked = await requestRepair(form({ code: publicCode, contactName: 'a', contactPhone: '0812345678', symptom: 'b' }));
      expect(asked).toEqual({ message: 'แจ้งซ่อมแล้ว' });
      await sendPending();
      expect(await db.notification.findFirst()).toMatchObject({ sentAt: null, attempts: 1, lastError: expect.stringContaining('500') });
      status = 200;
      await sendPending();
      await sendPending();
      expect(calls).toEqual([{ key: calls[0].key, to: 'G1' }, { key: calls[0].key, to: 'G1' }]);
      expect((await db.notification.findFirstOrThrow()).sentAt).not.toBeNull();
    });

    it('reports late jobs once a day, after eight in the morning', async () => {
      await db.repairJob.create({ data: { assetId: (await machine()).id, contactName: 'x', symptom: 'x', dueDate: new Date('2026-01-01') } });
      const at = (time: string) => new Date(`2026-12-29T${time}:00+07:00`);
      await queueLateJobs(at('07:59'));
      expect(await db.notification.count()).toBe(0);
      await queueLateJobs(at('08:00'));
      await queueLateJobs(at('18:00'));
      expect(await db.notification.count()).toBe(1);
    });

    it('refuses a forged webhook call', async () => {
      vi.stubEnv('LINE_CHANNEL_SECRET', 's');
      const body = JSON.stringify({ events: [{ type: 'join', source: { type: 'group', groupId: 'EVIL' } }] });
      const call = await webhook(new Request('http://x', { method: 'POST', body, headers: { 'x-line-signature': 'bm90IHJlYWw=' } }));
      expect(call.status).toBe(401);
      expect(await db.lineGroup.count()).toBe(0);
    });
  });
});
