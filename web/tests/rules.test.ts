/** Rules that need no database. The numbers come from the tests of the previous system. */
import { createHmac } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { searchAssets } from '@/lib/assets';
import { diff } from '@/lib/audit';
import { decode, parseBradmin, parseCsv, parseXml } from '@/lib/bradmin';
import { toCsv } from '@/lib/csv';
import { parseMonth, shiftMonth, showDay, thaiDay } from '@/lib/dates';
import { f } from '@/lib/fields';
import { imageType, withPhoto } from '@/lib/images';
import { overLimit } from '@/lib/limit';
import { validSignature } from '@/lib/line';
import { computeBill, isLower, meterUsage } from '@/lib/meters';
import { overlaps } from '@/lib/rates';
import { canStep, searchRepairs, STATUS, warrantyEnd, type Status, type StepName } from '@/lib/repairs';
import { repairTotals } from '@/lib/totals';

const day = (text: string) => new Date(`${text}T00:00:00Z`);

describe('dates', () => {
  it('uses Thailand time for month edges, including the year end', () => {
    const month = parseMonth('2026-12')!;
    expect(month.start.toISOString()).toBe('2026-11-30T17:00:00.000Z');
    expect(month.end.toISOString()).toBe('2026-12-31T17:00:00.000Z');
    expect(month.lastDay).toEqual(day('2026-12-31'));
    expect(parseMonth('2026-13')).toBeNull();
    expect(parseMonth('x')).toBeNull();
  });
  it('uses the Thai calendar day', () => {
    expect(thaiDay(new Date('2026-12-28T17:30:00Z'))).toBe('2026-12-29');
    expect(showDay(new Date('2026-12-28T17:30:00Z'))).toBe(showDay(day('2026-12-29')));
    expect(showDay(day('2026-12-29'))).toContain('29');
  });
  it('moves between months across a year', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -23)).toBe('2024-02');
  });
});

describe('meters', () => {
  it('only bills when both readings exist and the counter went up', () => {
    const a = { bw: 100, color: 5 };
    expect(meterUsage(a, { bw: 150, color: 5 })).toEqual({ status: 'OK', usedBw: 50, usedColor: 0 });
    expect(meterUsage(null, a).status).toBe('NO_BASELINE');
    expect(meterUsage(a, null).status).toBe('MISSING');
    expect(meterUsage(a, { bw: 9, color: 5 }).status).toBe('RESET');
  });
  it('lets an imported all-black reading be split into colour later', () => {
    expect(isLower({ bw: 2_000, color: 21_500 }, { bw: 23_000, color: 0 })).toBe(false);
    expect(isLower({ bw: 2_000, color: 20_000 }, { bw: 23_000, color: 0 })).toBe(true);
    expect(isLower({ bw: 90, color: 60 }, { bw: 100, color: 5 })).toBe(true);
  });
  it('adds rent and pages × price without float drift', () => {
    const price = { priceBw: '0.5000', priceColor: '1.1100', monthlyRent: '41600.00' };
    expect(computeBill([{ usedBw: 62_793, usedColor: 3 }, { usedBw: null, usedColor: null }], price))
      .toMatchObject({ pagesBw: 62_793, amountBw: 31_396.5, amountColor: 3.33, total: 72_999.83 });
    expect(computeBill([{ usedBw: 10, usedColor: 0 }], null)).toMatchObject({ pagesBw: 10, total: null });
  });
  it('sees two price periods that share a day', () => {
    const first = { startDate: day('2026-01-01'), endDate: day('2026-06-30') };
    expect(overlaps(first, { startDate: day('2026-06-30'), endDate: null })).toBe(true);
    expect(overlaps(first, { startDate: day('2026-07-01'), endDate: null })).toBe(false);
    expect(overlaps({ startDate: day('2026-01-01'), endDate: null }, first)).toBe(true);
  });
});

describe('BRAdmin files', () => {
  it('reads colour and black-and-white counters, or only a total', () => {
    const rows = parseCsv([
      'Serial Number,Model Name,Total Page Count,Color Page Count,Monochrome Page Count,Location,Node Name',
      'SN-C1,Brother MFC-L3750CDW,10000,3000,7000,"Floor 1, East",NODE01',
      'SN-B1,Brother HL-L2370DN,"5,000",,,,',
      ',no serial,1,,,,',
    ].join('\r\n'));
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ serial: 'SN-C1', total: 10_000, color: 3_000, bw: 7_000, location: 'Floor 1, East', node: 'NODE01' });
    expect(rows[1]).toMatchObject({ total: 5_000, color: 0, bw: 5_000, location: null });
  });
  it('reads XML without mistaking the colour count for the total', () => {
    const [device] = parseXml(`<?xml version="1.0"?><Devices><Device><SerialNumber>SN-X</SerialNumber>
      <ColorPageCount>3000</ColorPageCount><MonochromePageCount>7000</MonochromePageCount><TotalPageCount>10000</TotalPageCount></Device></Devices>`);
    expect(device).toMatchObject({ serial: 'SN-X', total: 10_000, color: 3_000, bw: 7_000 });
  });
  it('keeps the last row of a repeated serial and refuses a file without any', () => {
    expect(parseBradmin('Serial Number,Total Page Count\nA,1\nA,2')).toMatchObject([{ serial: 'A', total: 2 }]);
    expect(() => parseBradmin('hello')).toThrow('Serial');
    expect(() => parseBradmin('')).toThrow('Serial');
  });
  it('reads Thai text saved by Windows', () => {
    expect(decode(new Uint8Array([0xaa, 0xd1, 0xe9, 0xb9]))).toBe('ชั้น');
  });
});

describe('repair steps', () => {
  const ALLOWED: Record<Status, StepName[]> = {
    REQUESTED: ['accept', 'refuse'],
    REPAIRING: ['wait', 'submit', 'cancel'],
    WAIT_PRICE: ['wait', 'resume', 'cancel'], WAIT_PARTS: ['wait', 'resume', 'cancel'], CLAIMING: ['wait', 'resume', 'cancel'],
    REVIEW: ['approve', 'reject'], READY: ['return'], CLOSED: ['reopen'], REFUSED: ['reopen'],
  };
  const steps = [...new Set(Object.values(ALLOWED).flat())];
  const can = (role: string, id: number, status: string, technicianId: number | null = 2) =>
    steps.filter((step) => canStep({ id, role }, { status, technicianId }, step)).sort();

  it.each(Object.keys(STATUS) as Status[])('from %s an admin can do only the planned steps', (status) => {
    expect(can('ADMIN', 1, status)).toEqual([...ALLOWED[status]].sort());
  });
  it('technicians never review or reopen, and leave other people’s jobs alone', () => {
    expect(can('TECHNICIAN', 2, 'REVIEW')).toEqual([]);
    expect(can('TECHNICIAN', 2, 'CLOSED')).toEqual([]);
    expect(can('TECHNICIAN', 3, 'REPAIRING')).toEqual([]);
    expect(can('TECHNICIAN', 3, 'REPAIRING', null)).toEqual(['cancel', 'submit', 'wait']);
    expect(can('TECHNICIAN', 3, 'READY')).toEqual(['return']);
  });
  it('finds a job by number with or without R', () => {
    for (const q of ['12', 'R00012', 'r12']) expect(searchRepairs(q).OR).toContainEqual({ id: 12 });
    expect(searchRepairs('0').OR).not.toContainEqual({ id: 0 });
  });
  it('adds up prices in whole satang', () => {
    expect(repairTotals([{ qty: 3, unitPrice: '0.10' }, { qty: 1, unitPrice: '1000.05' }], true))
      .toEqual({ subtotal: 1000.35, tax: 70.02, total: 1070.37 });
  });
  it('gives no warranty until the job is closed', () => {
    expect(warrantyEnd({ closedAt: null, warrantyDays: 30 })).toBeNull();
    expect(warrantyEnd({ closedAt: day('2026-12-01'), warrantyDays: 30 })).toEqual(day('2026-12-31'));
  });
});

describe('what comes from outside', () => {
  afterEach(() => { vi.unstubAllEnvs(); });

  it('reads form fields and refuses wrong ones', () => {
    expect(f.optMoney().parse(' 1,250.50 ')).toBe('1250.50');
    expect(f.optMoney().parse('')).toBeNull();
    expect(f.money().safeParse('-5').success).toBe(false);
    expect(f.money().safeParse('1.234').success).toBe(false);
    expect(f.day.parse('2026-02-28')).toEqual(day('2026-02-28'));
    for (const bad of ['', '2026-13-01', '28/02/2026']) expect(f.day.safeParse(bad).success).toBe(false);
    expect(f.id.safeParse('').success).toBe(false);
  });
  it('knows a picture by its bytes, not its name', () => {
    expect(imageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpg');
    expect(imageType(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeNull();
    expect(imageType(new Uint8Array())).toBeNull();
  });
  it('keeps a photo only when its record is saved', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'photos-'));
    vi.stubEnv('UPLOAD_DIR', dir);
    const photo = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], 'a.jpg');
    await expect(withPhoto(photo, async () => { throw new Error('not saved'); })).rejects.toThrow('not saved');
    expect(await readdir(dir)).toEqual([]);
    const name = await withPhoto(photo, async (file) => file);
    expect(await readdir(dir)).toEqual([name]);
    expect(await withPhoto(new File([], ''), async (file) => file)).toBeNull();
    await rm(dir, { recursive: true });
  });
  it('keeps Excel from running exported text', () => {
    expect(toCsv([['=1+1', 'a,"b"', -5, null]])).toBe('\ufeff\'=1+1,"a,""b""",-5,\r\n');
  });
  it('understands scanned labels, old and new', () => {
    expect(searchAssets('http://x/s/abcdefghijklmnopqrstuv')).toEqual({ publicCode: 'abcdefghijklmnopqrstuv' });
    expect(searchAssets('http://x:3000/assets/12')).toEqual({ id: 12 });
  });
  it('accepts only a LINE signature made with our secret', () => {
    const body = '{"events":[]}';
    const sign = (secret: string) => createHmac('sha256', secret).update(body).digest('base64');
    expect(validSignature(body, sign(''))).toBe(false); // no secret set up yet
    vi.stubEnv('LINE_CHANNEL_SECRET', 'secret');
    expect(validSignature(body, sign('secret'))).toBe(true);
    expect(validSignature('{"events":[1]}', sign('secret'))).toBe(false);
    expect(validSignature(body, sign('other'))).toBe(false);
    expect(validSignature(body, null)).toBe(false);
  });
  it('stops after the allowed number of tries, then allows again', () => {
    const at = 1_000_000;
    expect([1, 2, 3].map(() => overLimit('k', 2, 1, at))).toEqual([false, false, true]);
    expect(overLimit('k', 2, 1, at + 60_001)).toBe(false);
  });
  it('writes down what changed but never a secret', () => {
    expect(diff({ id: 1, name: 'a', phone: '1', passwordHash: 'x' }, { id: 1, name: 'b', phone: '1', passwordHash: 'y' }))
      .toEqual([{ field: 'name', from: 'a', to: 'b' }, { field: 'passwordHash', from: '•••', to: '•••' }]);
  });
});
