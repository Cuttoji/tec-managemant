/** Monthly meter readings and the bill they produce. */
import type { MeterReading, Prisma } from '@prisma/client';

import { thaiDay, type Month } from './dates';
import { db, type Tx } from './db';
import { UserError } from './errors';
import { isAdmin, type Actor } from './permissions';

export interface Reading { bw: number; color: number }

/** OK can be billed. RESET: the counter went down, for example after a new main board. */
export type MeterStatus = 'OK' | 'MISSING' | 'NO_BASELINE' | 'RESET';

export const METER_STATUS: Record<MeterStatus, string> = {
  OK: 'ครบ', MISSING: 'ยังไม่จด', NO_BASELINE: 'ไม่มีเลขเดือนก่อน', RESET: 'เลขน้อยกว่าเดือนก่อน',
};

export interface Usage { status: MeterStatus; usedBw: number | null; usedColor: number | null }

export function meterUsage(previous: Reading | null, current: Reading | null): Usage {
  const none = (status: MeterStatus) => ({ status, usedBw: null, usedColor: null });
  if (!current) return none('MISSING');
  if (!previous) return none('NO_BASELINE');
  const usedBw = current.bw - previous.bw;
  const usedColor = current.color - previous.color;
  return usedBw < 0 || usedColor < 0 ? none('RESET') : { status: 'OK', usedBw, usedColor };
}

/**
 * Is `later` impossible after `earlier`? Imported readings put every page under black-and-white,
 * so when one side has no colour only the totals can be compared.
 */
export function isLower(later: Reading, earlier: Reading): boolean {
  if (later.bw + later.color < earlier.bw + earlier.color) return true;
  if (later.color === 0 || earlier.color === 0) return false;
  return later.bw < earlier.bw || later.color < earlier.color;
}

const monthOf = (reading: { readAt: Date }) => thaiDay(reading.readAt).slice(0, 7);

/** The newest reading per machine within a time range. */
async function lastReadings(client: Tx, assetIds: number[], readAt: Prisma.DateTimeFilter) {
  const rows = await client.meterReading.findMany({
    where: { assetId: { in: assetIds }, readAt },
    orderBy: [{ assetId: 'asc' }, { readAt: 'desc' }, { id: 'desc' }],
    distinct: ['assetId'],
  });
  return new Map(rows.map((r) => [r.assetId, r]));
}

/** One row per printer: the last reading before the month, the last one in it, and the difference. */
export async function monthlyMeters(month: Month, filter: Prisma.AssetWhereInput = {}) {
  const assets = await db.asset.findMany({
    where: {
      AND: [
        filter,
        { type: 'PRINTER', status: { not: 'REJECTED' } },
        { OR: [{ status: { not: 'RETIRED' } }, { retiredAt: { gte: month.start } }] },
      ],
    },
    select: {
      id: true, tag: true, serial: true, brand: true, model: true, contractId: true,
      customer: { select: { name: true } }, location: { select: { name: true } },
    },
    orderBy: [{ customerId: 'asc' }, { locationId: 'asc' }, { id: 'asc' }],
  });
  const ids = assets.map((a) => a.id);
  const [before, during] = await Promise.all([
    lastReadings(db, ids, { lt: month.start }),
    lastReadings(db, ids, { gte: month.start, lt: month.end }),
  ]);
  return assets.map((asset) => {
    const previous = before.get(asset.id) ?? null;
    const current = during.get(asset.id) ?? null;
    return { asset, previous, current, ...meterUsage(previous, current) };
  });
}

/**
 * Saves readings for a month, all or nothing. Staff record this month, going up from the last
 * reading. An admin also corrects: their numbers are compared with the months around this one.
 */
export async function saveReadings(
  tx: Tx, month: Month, readings: (Reading & { assetId: number })[], user: Pick<Actor, 'id' | 'role'>, now = new Date(),
) {
  if (month.start > now) throw new UserError('ยังจดมิเตอร์ของเดือนในอนาคตไม่ได้');
  const past = month.end <= now;
  if (past && !isAdmin(user)) throw new UserError('เฉพาะผู้ดูแลแก้เลขของเดือนที่ผ่านมาได้');
  const ids = readings.map((r) => r.assetId);
  if (new Set(ids).size !== ids.length) throw new UserError('มีเครื่องซ้ำในรายการ');
  const found = await tx.asset.count({ where: { id: { in: ids }, type: 'PRINTER' } });
  if (found !== ids.length) throw new UserError('ไม่พบเครื่องพิมพ์บางเครื่องในทะเบียน');

  const lower = await lastReadings(tx, ids, { lt: isAdmin(user) ? month.start : month.end });
  // The last reading of a month is the one that counts: earlier ones in it may have been corrected.
  const upper = new Map<number, MeterReading>();
  if (past) {
    const later = await tx.meterReading.findMany({
      where: { assetId: { in: ids }, readAt: { gte: month.end } }, orderBy: [{ readAt: 'asc' }, { id: 'asc' }],
    });
    for (const r of later) {
      const next = upper.get(r.assetId);
      if (!next || monthOf(next) === monthOf(r)) upper.set(r.assetId, r);
    }
  }
  const fields: Record<string, string> = {};
  for (const r of readings) {
    const lo = lower.get(r.assetId);
    const hi = upper.get(r.assetId);
    if (lo && isLower(r, lo)) fields[r.assetId] = `ต้องไม่น้อยกว่าครั้งก่อน (ขาวดำ ${lo.bw} / สี ${lo.color})`;
    else if (hi && isLower(hi, r)) fields[r.assetId] = `ต้องไม่เกินครั้งถัดไป (ขาวดำ ${hi.bw} / สี ${hi.color})`;
  }
  const wrong = Object.keys(fields).length;
  if (wrong > 0) throw new UserError(`เลขมิเตอร์ ${wrong} เครื่องไม่ถูกต้อง ยังไม่ได้บันทึกเครื่องใดเลย`, fields);

  const readAt = past ? new Date(month.end.getTime() - 1000) : now;
  await tx.meterReading.createMany({
    data: readings.map(({ assetId, bw, color }) => ({ assetId, bw, color, readAt, userId: user.id })),
  });
}

/** Whole satang, so sums never drift. A price per page has at most four decimals. */
const satang = (pages: number, price: unknown) => Math.round((pages * Math.round(Number(price) * 10_000)) / 100);

export function computeBill(
  usage: Pick<Usage, 'usedBw' | 'usedColor'>[],
  price: { priceBw: unknown; priceColor: unknown; monthlyRent: unknown } | null,
) {
  const pagesBw = usage.reduce((sum, u) => sum + (u.usedBw ?? 0), 0);
  const pagesColor = usage.reduce((sum, u) => sum + (u.usedColor ?? 0), 0);
  if (!price) return { pagesBw, pagesColor, rent: null, amountBw: null, amountColor: null, total: null };
  const bw = satang(pagesBw, price.priceBw);
  const color = satang(pagesColor, price.priceColor);
  const rent = Math.round(Number(price.monthlyRent) * 100);
  return {
    pagesBw, pagesColor,
    rent: rent / 100, amountBw: bw / 100, amountColor: color / 100, total: (rent + bw + color) / 100,
  };
}

/**
 * Rent + pages × price for each contract active in the month. A machine keeps only its current
 * contract, so moving it to another contract also moves its past months.
 */
export async function monthlyBills(month: Month) {
  const active = { startDate: { lte: month.lastDay }, OR: [{ endDate: null }, { endDate: { gte: month.firstDay } }] };
  const [contracts, meters] = await Promise.all([
    db.contract.findMany({
      where: active,
      include: {
        customer: { select: { name: true } },
        // When a price changes mid-month, the newer one covers the whole month.
        rates: { where: active, orderBy: { startDate: 'desc' }, take: 1 },
      },
      orderBy: [{ customerId: 'asc' }, { name: 'asc' }],
    }),
    monthlyMeters(month),
  ]);
  return {
    items: contracts.map(({ rates, ...contract }) => {
      const machines = meters.filter((m) => m.asset.contractId === contract.id);
      return {
        contract, rate: rates[0] ?? null, machines,
        notCounted: machines.filter((m) => m.status !== 'OK').length,
        ...computeBill(machines, rates[0] ?? null),
      };
    }),
    withoutContract: meters.filter((m) => m.asset.contractId === null).length,
  };
}
