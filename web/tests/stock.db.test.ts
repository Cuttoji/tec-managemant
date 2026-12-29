/** Stock, meters, bills and reports against a real database. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const world = vi.hoisted(() => ({ user: null as unknown }));
vi.mock('@/lib/auth', () => ({ getUser: async () => world.user }));
vi.mock('next/cache', () => ({ refresh: () => {} }));
vi.mock('next/navigation', () => ({ redirect: (to: string) => { throw new Error(`redirect ${to}`); } }));
vi.mock('next/server', () => ({ after: () => {} }));

import { addRate } from '@/app/(app)/customers/actions';
import { saveMeters } from '@/app/(app)/meters/actions';
import { createRepair, returnPart, takePart } from '@/app/(app)/repairs/actions';
import { closeClaim, createClaim, receive, recount, transfer } from '@/app/(app)/stock/actions';
import { runImport } from '@/lib/bradmin';
import { parseMonth, thaiDay, thisMonth } from '@/lib/dates';
import { db } from '@/lib/db';
import { monthlyBills, saveReadings } from '@/lib/meters';
import { partsUsed, rangeFrom, repairsIn, summarize } from '@/lib/reports';
import { centralStore } from '@/lib/stock';

import { form, intake, machine, next, opened, person } from './world';

const as = (user: unknown) => { world.user = user; };

describe.skipIf(!process.env.TEST_DATABASE_URL)('stock and meters in the database', () => {
  let admin: Awaited<ReturnType<typeof person>>;
  let tech: typeof admin;
  let other: typeof admin;
  let central: number;
  beforeEach(async () => {
    [admin, tech, other] = [await person('ADMIN'), await person('TECHNICIAN'), await person('TECHNICIAN')];
    central = (await centralStore(db)).id;
  });
  const newPart = (kind: 'PART' | 'CONSUMABLE') => db.part.create({ data: { code: `P${next()}`, name: 'หมึก', kind, unit: 'ตลับ' } });
  const balance = async (partId: number, locationId = central) =>
    (await db.stockBalance.findUnique({ where: { partId_locationId: { partId, locationId } } }))?.qty ?? 0;
  const lots = async (partId: number) =>
    (await db.stockLot.findMany({ where: { partId, qtyLeft: { gt: 0 } }, orderBy: { id: 'asc' } })).map((l) => [l.qtyLeft, Number(l.unitCost)]);

  it('uses the oldest lots first and returns parts at the cost they left with', async () => {
    const part = await newPart('CONSUMABLE');
    as(admin);
    expect((await receive(form({ partId: part.id, qty: 5 }))).fields).toHaveProperty('unitCost');
    await receive(form({ partId: part.id, qty: 5, unitCost: 10 }));
    await receive(form({ partId: part.id, qty: 5, unitCost: 11 }));

    as(tech);
    const id = await opened(createRepair(intake((await machine()).id, { technicianId: tech.id })));
    const move = { id, partId: part.id, locationId: central };
    expect(await takePart(form({ ...move, qty: 7 }))).toEqual({ message: 'เบิกแล้ว' });
    expect(await lots(part.id)).toEqual([[3, 11]]);
    expect(await db.stockMovement.findFirst({ where: { repairId: id } })).toMatchObject({ type: 'JOB_USE', qty: -7, balanceAfter: 3 });
    expect((await takePart(form({ ...move, qty: 4 }))).error).toContain('ไม่พอ');
    expect((await returnPart(form({ ...move, qty: 8 }))).error).toContain('(7)');
    await returnPart(form({ ...move, qty: 7 }));
    expect(await balance(part.id)).toBe(10);
    expect(await lots(part.id)).toEqual([[3, 11], [7, 10.29]]); // 72 baht over 7 pieces
    expect((await returnPart(form({ ...move, qty: 1 }))).error).toContain('(0)');
  });

  it('moves lots with their cost and keeps technicians out of other jobs and bags', async () => {
    const part = await newPart('CONSUMABLE');
    as(admin);
    await receive(form({ partId: part.id, qty: 3, unitCost: 10 }));
    await receive(form({ partId: part.id, qty: 5, unitCost: 12 }));
    await transfer(form({ partId: part.id, locationId: central, toUserId: tech.id, qty: 4 }));
    const bag = await db.stockLocation.findUniqueOrThrow({ where: { userId: tech.id } });
    expect([await balance(part.id), await balance(part.id, bag.id)]).toEqual([4, 4]);
    expect(await lots(part.id)).toEqual([[4, 12], [3, 10], [1, 12]]);

    const id = await opened(createRepair(intake((await machine()).id, { technicianId: tech.id })));
    as(other);
    expect((await takePart(form({ id, partId: part.id, locationId: central, qty: 1 }))).error).toBe('งานนี้เป็นของช่างคนอื่น');
    expect((await receive(form({ partId: part.id, qty: 1, unitCost: 1 }))).error).toContain('สิทธิ์');
    const mine = await opened(createRepair(intake((await machine()).id, { technicianId: other.id })));
    expect((await takePart(form({ id: mine, partId: part.id, locationId: bag.id, qty: 1 }))).error).toContain('คลังกลาง');
  });

  it('never goes below zero when two people take the last piece', async () => {
    const part = await newPart('CONSUMABLE');
    as(admin);
    await receive(form({ partId: part.id, qty: 1, unitCost: 10 }));
    const ids = [await opened(createRepair(intake((await machine()).id))), await opened(createRepair(intake((await machine()).id)))];
    const results = await Promise.all(ids.map((id) => takePart(form({ id, partId: part.id, locationId: central, qty: 1 }))));
    expect(results.filter((r) => r.error)).toHaveLength(1);
    expect(await balance(part.id)).toBe(0);
  });

  it('corrects a count only when the balance is still what was seen', async () => {
    const part = await newPart('CONSUMABLE');
    as(admin);
    await receive(form({ partId: part.id, qty: 5, unitCost: 9.5 }));
    const count = { partId: part.id, locationId: central, note: 'นับสต็อก' };
    expect((await recount(form({ ...count, seen: 6, counted: 4 }))).error).toContain('เปลี่ยน');
    await recount(form({ ...count, seen: 5, counted: 8 }));
    expect(await lots(part.id)).toEqual([[5, 9.5], [3, 9.5]]);
    await recount(form({ ...count, seen: 8, counted: 2 }));
    expect(await lots(part.id)).toEqual([[2, 9.5]]);
  });

  it('puts a received claim into the central store once', async () => {
    const part = await newPart('PART');
    const claim = { number: `C${next()}`, supplier: 'x', partId: part.id, qty: 2, sentDate: thaiDay() };
    as(admin);
    await createClaim(form(claim));
    const { id } = await db.claim.findUniqueOrThrow({ where: { number: claim.number } });
    const results = await Promise.all([closeClaim(form({ id, status: 'RECEIVED' })), closeClaim(form({ id, status: 'RECEIVED' }))]);
    expect(results.filter((r) => r.error)).toHaveLength(1);
    expect(await balance(part.id)).toBe(2);
    expect((await createClaim(form({ ...claim, number: 'x', partId: (await newPart('CONSUMABLE')).id }))).error).toContain('วัสดุ');
  });

  it('imports counters, adding unknown machines for review', async () => {
    const known = await machine({ type: 'COMPUTER', tag: `T${next()}` });
    const at = new Date('2026-02-01T00:00:00Z');
    const device = { node: known.tag, model: 'HL', location: 'ห้อง 1', total: 1000, bw: 700, color: 300 };
    const serial = `new${next()}`;
    const result = await db.$transaction((tx) => runImport(tx, [
      { ...device, serial: known.serial.toLowerCase() }, { ...device, serial, total: null, bw: 0, color: 0 },
    ], 'f.csv', at, admin.id));
    expect(result).toEqual({ matched: 1, created: 1 });
    expect(await db.meterReading.findMany({ where: { assetId: known.id } })).toMatchObject([{ bw: 700, color: 300, readAt: at, source: 'BRADMIN' }]);
    expect(await db.asset.findUnique({ where: { id: known.id } })).toMatchObject({ type: 'PRINTER', model: 'HL', tag: known.tag });
    expect(await db.asset.findUnique({ where: { serial } })).toMatchObject({ status: 'PENDING', tag: null });
  });

  describe('meters and bills', () => {
    const now = new Date('2026-12-29T05:00:00Z');
    const save = (key: string, readings: { assetId: number; bw: number; color: number }[], user: { id: number; role: string }) =>
      db.$transaction((tx) => saveReadings(tx, parseMonth(key)!, readings, user, now));

    it('lets staff record this month and only admins the past', async () => {
      const { id } = await machine();
      const read = [{ assetId: id, bw: 120, color: 10 }];
      await expect(save('2026-11', read, tech)).rejects.toThrow('ผู้ดูแล');
      await expect(save('2027-01', read, admin)).rejects.toThrow('อนาคต');
      await expect(save('2026-12', [...read, ...read], tech)).rejects.toThrow('ซ้ำ');
      await save('2026-11', read, admin);
      expect((await db.meterReading.findFirstOrThrow({ where: { assetId: id } })).readAt.toISOString()).toBe('2026-11-30T16:59:59.000Z');

      await save('2026-12', [{ assetId: id, bw: 9000, color: 10 }], tech);
      const lower = [{ assetId: id, bw: 900, color: 10 }];
      await expect(save('2026-12', lower, tech)).rejects.toMatchObject({ fields: { [id]: expect.stringContaining('9000') } });
      await save('2026-12', lower, admin); // corrects the typing mistake
      await expect(save('2026-11', [{ assetId: id, bw: 901, color: 10 }], admin)).rejects.toThrow('ไม่ถูกต้อง');
    });

    it('stores nothing when one machine is wrong', async () => {
      const [good, bad] = [await machine(), await machine()];
      await save('2026-11', [{ assetId: bad.id, bw: 200, color: 0 }], admin);
      as(tech);
      const readings = [{ assetId: good.id, bw: 5, color: 0 }, { assetId: bad.id, bw: 1, color: 0 }];
      expect(Object.keys((await saveMeters(form({ month: thisMonth(), readings }))).fields ?? {})).toEqual([String(bad.id)]);
      expect(await db.meterReading.count({ where: { assetId: good.id } })).toBe(0);
    });

    it('bills each contract with the price of the month and says what is missing', async () => {
      const customer = await db.customer.create({ data: { name: 'ลูกค้า' } });
      const contract = await db.contract.create({ data: { customerId: customer.id, name: 'สัญญา', startDate: new Date('2026-01-01') } });
      const owned = { contractId: contract.id, customerId: customer.id };
      const a = await machine(owned);
      await machine(owned); // never read
      await save('2026-11', [{ assetId: a.id, bw: 1_000, color: 10 }], admin);
      await save('2026-12', [{ assetId: a.id, bw: 63_793, color: 13 }], tech);

      as(admin);
      const rate = { contractId: contract.id, priceBw: '0.4', priceColor: '1', monthlyRent: '100', startDate: '2026-01-01' };
      expect(await addRate(form(rate))).toEqual({ message: 'บันทึกแล้ว' });
      // The first price ends by itself the day before this one starts.
      expect(await addRate(form({ ...rate, priceBw: '0.5', priceColor: '1.11', monthlyRent: '41600', startDate: '2026-12-01' }))).toEqual({ message: 'บันทึกแล้ว' });
      expect((await addRate(form({ ...rate, startDate: '2026-06-01', endDate: '2026-07-01' }))).error).toContain('ทับ');

      const bill = async (key: string) => (await monthlyBills(parseMonth(key)!)).items.find((i) => i.contract.id === contract.id);
      expect(await bill('2026-12')).toMatchObject({ pagesBw: 62_793, pagesColor: 3, total: 72_999.83, notCounted: 1 });
      expect(await bill('2026-11')).toMatchObject({ rent: 100, total: 100, notCounted: 2 });
      expect(await bill('2025-12')).toBeUndefined();
    });
  });

  it('reports jobs per machine and parts without the returned ones', async () => {
    const asset = await machine();
    const part = await newPart('PART');
    as(admin);
    await receive(form({ partId: part.id, qty: 9 }));
    const id = await opened(createRepair(intake(asset.id)));
    await takePart(form({ id, partId: part.id, locationId: central, qty: 3 }));
    await returnPart(form({ id, partId: part.id, locationId: central, qty: 1 }));
    const range = rangeFrom(undefined, undefined);
    expect(range.keys).toHaveLength(6);
    expect((await partsUsed(range)).find((r) => r.asset.id === asset.id)).toMatchObject({ qty: 2 });
    const jobs = (await repairsIn(range)).filter((j) => j.assetId === asset.id);
    expect(summarize(jobs, range)).toMatchObject({ total: 1, open: 1, byMachine: [{ count: 1 }], byMonth: expect.arrayContaining([[thisMonth(), 1]]) });
  });
});
