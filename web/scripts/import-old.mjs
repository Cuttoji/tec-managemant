/**
 * Copies the old system's data into the new database. Reads the old one, never writes to it.
 *   node scripts/import-old.mjs            copy
 *   node scripts/import-old.mjs --check    only list what would change type
 * Safe to run again: rows that are already there stay as they are.
 */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

import { PrismaClient } from '@prisma/client';

process.chdir(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
if (existsSync('.env')) process.loadEnvFile('.env');

function oldUrl() {
  if (process.env.OLD_DATABASE_URL) return process.env.OLD_DATABASE_URL;
  const file = ['../backend/.env.local', '../backend/.env'].find(existsSync);
  const url = file && /^DATABASE_URL\s*=\s*["']?([^"'\r\n]+)/m.exec(readFileSync(file, 'utf8'))?.[1];
  if (!url) throw new Error('ใส่ OLD_DATABASE_URL ของระบบเดิม');
  return url;
}
if (oldUrl() === process.env.DATABASE_URL) throw new Error('DATABASE_URL ยังชี้ไปที่ฐานข้อมูลเดิม');

const old = new PrismaClient({ datasourceUrl: oldUrl() });
const db = new PrismaClient();
const rows = (table) => old.$queryRawUnsafe(`SELECT * FROM \`${table}\` ORDER BY id`);
const day = (date) => date && new Date(`${new Date(date.getTime() + 7 * 3_600_000).toISOString().slice(0, 10)}T00:00:00Z`);
const yes = (flag) => Number(flag) === 1;

try {
  const [users, permissions, customers, locations, contracts, rates, assets, counters, imports] = await Promise.all(
    ['User', 'UserPermission', 'Customer', 'Location', 'Contract', 'ContractRate', 'Asset', 'PageCounterLog', 'ImportLog'].map(rows),
  );
  for (const table of ['RepairJob', 'Part', 'LoanerLoan', 'ClaimRecord']) {
    const [{ n }] = await old.$queryRawUnsafe(`SELECT COUNT(*) AS n FROM \`${table}\``);
    if (n > 0) console.warn(`คำเตือน: ระบบเดิมมี ${table} ${n} รายการ สคริปต์นี้ไม่ได้ย้ายมา`);
  }

  // BRAdmin imports once stored printers as computers. Only printers have a page counter.
  const counted = new Set(counters.map((c) => c.assetId));
  const type = (a) => (a.type !== 'PRINTER' && counted.has(a.id) ? 'PRINTER' : a.type);
  const changed = assets.filter((a) => type(a) !== a.type);
  console.log(`เปลี่ยนชนิดเป็นเครื่องพิมพ์เพราะมีเลขมิเตอร์: ${changed.length} เครื่อง`);
  if (process.argv.includes('--check')) {
    for (const a of changed) console.log(`  #${a.id}\t${a.assetTag ?? '-'}\t${a.serialNumber}\t${a.type}\t${a.model ?? '-'}`);
    process.exit();
  }

  const may = (userId, permission) => permissions.some((p) => p.userId === userId && p.permission === permission);
  const status = (a) => (a.rejectedAt ? 'REJECTED' : !yes(a.isActive) ? 'RETIRED' : yes(a.needsReview) ? 'PENDING' : 'ACTIVE');
  const spec = (a) => [
    a.cpu && `CPU ${a.cpu}`, a.ramGb && `RAM ${a.ramGb} GB`, a.storageGb && `${a.storageType ?? 'Disk'} ${a.storageGb} GB`,
    a.os, a.warrantyDate && `ประกันถึง ${day(a.warrantyDate).toISOString().slice(0, 10)}`, a.notes,
  ].filter(Boolean).join('\n') || null;

  const copy = async (name, model, data) => {
    await model.createMany({ data, skipDuplicates: true });
    const there = await model.count({ where: { id: { in: data.map((d) => d.id) } } });
    console.log(`${there === data.length ? 'ครบ   ' : 'ไม่ครบ'} ${name}: เดิม ${data.length} ใหม่ ${there}`);
    if (there !== data.length) process.exitCode = 1;
  };
  // Rows keep their old numbers, so another person already holding one would silently get their work.
  const taken = (await db.user.findMany()).find((u) => users.some((o) => o.id === u.id && o.email !== u.email));
  if (taken) throw new Error(`ฐานข้อมูลใหม่มีผู้ใช้ ${taken.email} อยู่แล้ว ย้ายข้อมูลได้เฉพาะก่อนเริ่มใช้ระบบใหม่`);
  await copy('ผู้ใช้', db.user, users.map((u) => ({
    id: u.id, email: u.email, name: u.name, passwordHash: u.passwordHash, role: u.role, isActive: yes(u.isActive), createdAt: u.createdAt,
    canEditAssets: may(u.id, 'asset:edit'), canManageLocations: may(u.id, 'location:manage'), canManageStock: may(u.id, 'stock:manage'),
  })));
  await copy('ลูกค้า', db.customer, customers.map((c) => ({
    id: c.id, name: c.name, contactName: c.contactName, phone: c.phone, email: c.email, notes: c.notes, isActive: yes(c.isActive), createdAt: c.createdAt,
  })));
  await copy('สถานที่', db.location, locations.map((l) => ({
    id: l.id, customerId: l.customerId,
    name: [l.name, l.building && `อาคาร ${l.building}`, l.floor && `ชั้น ${l.floor}`].filter(Boolean).join(' ').slice(0, 191),
  })));
  await copy('สัญญา', db.contract, contracts.map((c) => ({
    id: c.id, customerId: c.customerId, name: c.name, startDate: c.startDate, endDate: c.endDate, notes: c.description,
  })));
  await copy('ราคา', db.contractRate, rates.map((r) => ({
    id: r.id, contractId: r.contractId, priceBw: r.pricePerPageBw, priceColor: r.pricePerPageColor, monthlyRent: r.monthlyRent,
    startDate: r.effectiveFrom, endDate: r.effectiveTo,
  })));
  await copy('ครุภัณฑ์', db.asset, assets.map((a) => ({
    id: a.id, tag: a.assetTag?.trim() || null, serial: a.serialNumber?.trim() || `ไม่มี-${a.id}`, type: type(a), brand: a.brand, model: a.model,
    spec: spec(a), status: status(a), retiredAt: a.retiredAt,
    publicCode: randomBytes(16).toString('base64url'), purchaseDate: day(a.purchaseDate),
    customerId: a.customerId, locationId: a.locationId, contractId: a.contractId, createdAt: a.createdAt,
  })));
  await copy('เลขมิเตอร์', db.meterReading, counters.map((c) => ({
    id: c.id, assetId: c.assetId, bw: c.totalBw ?? c.total, color: c.totalColor ?? 0, readAt: c.recordedAt,
    source: c.source === 'BRADMIN_IMPORT' ? 'BRADMIN' : 'MANUAL',
  })));
  await copy('ประวัตินำเข้า', db.importLog, imports.map((i) => ({
    id: i.id, filename: i.filename.slice(0, 191), matched: 0, created: i.unmatchedCount, userId: i.createdBy, createdAt: i.createdAt,
  })));
  if ((await db.stockLocation.count({ where: { type: 'CENTRAL' } })) === 0) {
    await db.stockLocation.create({ data: { name: 'คลังกลาง', type: 'CENTRAL' } });
  }
} finally {
  await Promise.all([old.$disconnect(), db.$disconnect()]);
}
