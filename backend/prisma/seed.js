/**
 * seed.js — Prisma seed script (plain CJS, no ts-node needed)
 *
 * Usage:
 *   node prisma/seed.js              → runs seed:base only
 *   SEED_MODE=demo node prisma/seed.js  → runs seed:base + seed:demo
 *
 * npm scripts (package.json):
 *   "seed":      "node prisma/seed.js"
 *   "seed:demo": "cross-env SEED_MODE=demo node prisma/seed.js"
 *
 * Required env:
 *   DATABASE_URL           — MySQL connection string
 *
 * Optional env (seed:base):
 *   SEED_ADMIN_EMAIL       — default: admin@demo.com
 *   SEED_ADMIN_PASSWORD    — default: demo1234  (only used in non-production)
 *
 * Safety:
 *   - Passwords are NEVER printed to stdout.
 *   - On NODE_ENV=production, seed:demo is blocked unless ALLOW_DEMO_SEED=true.
 *   - seed:base uses upsert → safe to run repeatedly.
 */

'use strict';

const { PrismaClient } = require('@prisma/client');
const bcrypt           = require('bcryptjs');

// ─── Env guards ───────────────────────────────────────────────────────────────

if (!process.env.DATABASE_URL) {
  console.error('❌ DATABASE_URL is not set.');
  console.error('   Export it before running: $env:DATABASE_URL="mysql://..."');
  process.exit(1);
}

const IS_PROD = process.env.NODE_ENV === 'production';
const MODE    = (process.env.SEED_MODE ?? 'base').toLowerCase();

if (MODE === 'demo' && IS_PROD && process.env.ALLOW_DEMO_SEED !== 'true') {
  console.error('❌ seed:demo is blocked on NODE_ENV=production.');
  console.error('   Set ALLOW_DEMO_SEED=true to override (not recommended).');
  process.exit(1);
}

const db = new PrismaClient();

// ─── seed:base ────────────────────────────────────────────────────────────────
// Creates the first ADMIN user and the central warehouse StockLocation.
// Safe to run on an existing database (upsert / findFirst).

async function seedBase() {
  console.log('🌱 seed:base — creating baseline records...');

  const adminEmail    = process.env.SEED_ADMIN_EMAIL    ?? 'admin@demo.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'demo1234';

  const adminHash = await bcrypt.hash(adminPassword, 10);

  const admin = await db.user.upsert({
    where:  { email: adminEmail },
    update: {},
    create: {
      name:         'System Admin',
      email:        adminEmail,
      passwordHash: adminHash,
      role:         'ADMIN',
      isActive:     true,
    },
  });

  console.log(`   ✅ Admin user: ${admin.email} (id=${admin.id})`);
  // Password intentionally NOT logged.

  // Central warehouse — exactly one CENTRAL location (Phase 3.2).
  const central = await db.stockLocation.findFirst({ where: { type: 'CENTRAL' } })
    ?? await db.stockLocation.create({
      data: { name: 'คลังกลาง', type: 'CENTRAL', isActive: true },
    });
  console.log(`   ✅ Central warehouse: ${central.name} (id=${central.id})`);

  console.log('✅ seed:base complete.');
  return { admin, central };
}

// ─── seed:demo ────────────────────────────────────────────────────────────────
// Populates realistic demo data: customers, contracts, locations, assets,
// page counters, and maintenance tickets with relative dates.

async function seedDemo(ctx) {
  const { admin } = ctx;
  console.log('🌱 seed:demo — populating demo data...');

  // ── Technicians ─────────────────────────────────────────────────────────────
  const demoHash = await bcrypt.hash('demo1234', 10);

  const tech1 = await db.user.upsert({
    where:  { email: 'tech@demo.com' },
    update: {},
    create: {
      name:         'สมชาย ช่างเทค',
      email:        'tech@demo.com',
      passwordHash: demoHash,
      role:         'TECHNICIAN',
      primarySkill: 'Printer',
      isActive:     true,
    },
  });

  const tech2 = await db.user.upsert({
    where:  { email: 'tech2@demo.com' },
    update: {},
    create: {
      name:         'สมหญิง ซ่อมดี',
      email:        'tech2@demo.com',
      passwordHash: demoHash,
      role:         'TECHNICIAN',
      primarySkill: 'Computer',
      isActive:     true,
    },
  });

  const techPerms = [
    'maintenance:claim',
    'maintenance:complete',
    'maintenance:edit',
    'stock:view',
  ];
  for (const userId of [tech1.id, tech2.id]) {
    for (const permission of techPerms) {
      await db.userPermission.upsert({
        where:  { userId_permission: { userId, permission } },
        update: {},
        create: { userId, permission, grantedBy: admin.id },
      });
    }
  }
  console.log('   ✅ Technicians seeded');

  // ── Customers ───────────────────────────────────────────────────────────────
  const custOboj = await db.customer.upsert({
    where:  { id: 1 },
    update: {},
    create: { name: 'อบจ.ระยอง', contactName: 'คุณสมศักดิ์', phone: '038-123456', isActive: true },
  });

  const custTaksin = await db.customer.upsert({
    where:  { id: 2 },
    update: {},
    create: { name: 'โรงเรียนตากสิน', contactName: 'คุณวิภา', phone: '038-654321', isActive: true },
  });
  console.log('   ✅ Customers seeded');

  // ── Contracts ───────────────────────────────────────────────────────────────
  const now = new Date();
  const y   = now.getFullYear();

  const contractOboj = await db.contract.upsert({
    where:  { id: 1 },
    update: {},
    create: {
      customerId:  custOboj.id,
      name:        `สัญญาบริการพิมพ์ อบจ.ระยอง ${y}`,
      startDate:   new Date(`${y}-01-01`),
      endDate:     new Date(`${y}-12-31`),
      description: 'สัญญาบริการซ่อม+เปลี่ยนวัสดุ ระยะเวลา 1 ปี',
      contractedQty: 2,
    },
  });

  const contractTaksin = await db.contract.upsert({
    where:  { id: 2 },
    update: {},
    create: {
      customerId:  custTaksin.id,
      name:        `สัญญาบริการพิมพ์ ตากสิน ${y}`,
      startDate:   new Date(`${y}-01-01`),
      endDate:     new Date(`${y}-12-31`),
      description: 'สัญญาบริการรายปี',
      contractedQty: 1,
    },
  });
  console.log('   ✅ Contracts seeded');

  // ── Contract rates (idempotent — only create when none exist) ────────────────
  if (await db.contractRate.count() === 0) {
    await db.contractRate.createMany({
      data: [
        {
          contractId:        contractOboj.id,
          pricePerPageBw:    0.5,
          pricePerPageColor: 3.0,
          effectiveFrom:     new Date(`${y}-01-01`),
        },
        {
          contractId:        contractTaksin.id,
          pricePerPageBw:    0.6,
          pricePerPageColor: 3.5,
          effectiveFrom:     new Date(`${y}-01-01`),
        },
      ],
    });
    console.log('   ✅ Contract rates seeded');
  } else {
    console.log('   ℹ️  Contract rates already exist — skipped');
  }

  // ── Locations ───────────────────────────────────────────────────────────────
  const locOboj = await db.location.upsert({
    where:  { id: 1 },
    update: {},
    create: {
      name:       'อบจ.ระยอง — อาคาร 1',
      building:   'อาคาร 1',
      floor:      'ชั้น 1',
      customerId: custOboj.id,
    },
  });

  const locTaksin = await db.location.upsert({
    where:  { id: 2 },
    update: {},
    create: {
      name:       'ตากสิน — อาคารหลัก',
      building:   'อาคารหลัก',
      floor:      'ชั้น 2',
      customerId: custTaksin.id,
    },
  });

  const locIT = await db.location.upsert({
    where:  { id: 3 },
    update: {},
    create: { name: 'ห้อง IT — บริษัท', building: 'อาคาร 2', floor: 'ชั้น 3' },
  });
  console.log('   ✅ Locations seeded');

  // ── Assets ───────────────────────────────────────────────────────────────────
  const assetsData = [
    // อบจ.ระยอง
    {
      assetTag: 'PRN-001', serialNumber: 'BRO-SN-001',
      type: 'PRINTER', brand: 'Brother', model: 'MFC-L3750CDW',
      locationId: locOboj.id, customerId: custOboj.id, contractId: contractOboj.id,
      isActive: true, needsReview: false,
    },
    {
      assetTag: 'PRN-002', serialNumber: 'BRO-SN-002',
      type: 'PRINTER', brand: 'Brother', model: 'HL-L2370DN',
      locationId: locOboj.id, customerId: custOboj.id, contractId: contractOboj.id,
      isActive: true, needsReview: false,
    },
    // ตากสิน
    {
      assetTag: 'PRN-003', serialNumber: 'BRO-SN-003',
      type: 'PRINTER', brand: 'Brother', model: 'MFC-J995DW',
      locationId: locTaksin.id, customerId: custTaksin.id, contractId: contractTaksin.id,
      isActive: true, needsReview: false,
    },
    // IT ภายใน
    {
      assetTag: 'PC-001', serialNumber: 'PC-SN-001',
      type: 'COMPUTER', brand: 'Dell', model: 'OptiPlex 7080',
      locationId: locIT.id, isActive: true, needsReview: false,
      cpu: 'Intel Core i7-10700', ramGb: 16, storageType: 'SSD', storageGb: 512, os: 'Windows 11 Pro',
    },
    {
      assetTag: 'PC-002', serialNumber: 'PC-SN-002',
      type: 'COMPUTER', brand: 'HP', model: 'ProDesk 400 G7',
      locationId: locIT.id, isActive: true, needsReview: false,
      cpu: 'Intel Core i5-10500', ramGb: 8, storageType: 'SSD', storageGb: 256, os: 'Windows 10 Pro',
    },
    // เครื่องใหม่รอ approve
    {
      serialNumber: 'BRO-SN-NEW',
      type: 'PRINTER', brand: 'Brother', model: 'DCP-L2550DN',
      locationId: locTaksin.id, customerId: custTaksin.id, contractId: contractTaksin.id,
      isActive: false, needsReview: true,
    },
  ];

  const createdAssets = [];
  for (const a of assetsData) {
    const asset = await db.asset.upsert({
      where:  { serialNumber: a.serialNumber },
      update: {},
      create: a,
    });
    createdAssets.push(asset);
  }
  console.log('   ✅ Assets seeded');

  // ── Page counters (idempotent — only create when none exist) ─────────────────
  if (await db.pageCounterLog.count() === 0) {
    // Use fixed values so reports are deterministic between seed runs
    const pageCounts = [32500, 15000, 8200, 0, 0];
    let printerIndex = 0;
    for (let i = 0; i < createdAssets.length; i++) {
      const asset = createdAssets[i];
      if (asset.type !== 'PRINTER' || !asset.isActive) continue;
      const total = pageCounts[i] ?? 10000;
      // Alternate colour-capable / monochrome printers (deterministic split).
      const totalColor = printerIndex % 2 === 0 ? Math.round(total * 0.3) : 0;
      await db.pageCounterLog.create({
        data: {
          assetId: asset.id,
          total,
          totalBw: total - totalColor,
          totalColor,
          source: 'MANUAL',
        },
      });
      printerIndex++;
    }
    console.log('   ✅ Page counters seeded');
  } else {
    console.log('   ℹ️  Page counters already exist — skipped');
  }

  // ── Maintenance tickets (idempotent via count guard) ─────────────────────────
  if (await db.maintenanceLog.count() > 0) {
    console.log('   ℹ️  Maintenance tickets already exist — skipped');
    return;
  }

  const printer1 = createdAssets[0]; // PRN-001
  const printer2 = createdAssets[1]; // PRN-002
  const pc1      = createdAssets[3]; // PC-001

  // Relative dates: tickets happened 30 / 20 / 2 days ago
  const daysAgo = (n) => new Date(Date.now() - n * 24 * 3600 * 1000);

  // T1 — REVIEWED (ประมาณ 30 วันที่แล้ว)
  const t1 = await db.maintenanceLog.create({
    data: {
      assetId: printer1.id, dispatcherId: admin.id,
      technicianId: tech1.id, reviewedBy: admin.id,
      issueDetails:  'หมึกหมด ต้องเปลี่ยน toner',
      symptom:       'พิมพ์ไม่ออก',
      repairDetails: 'เปลี่ยน toner ใหม่ TN-267BK',
      totalPageAtRepair: 32500,
      status: 'REVIEWED',
      claimedAt:   daysAgo(30),
      completedAt: new Date(daysAgo(30).getTime() + 2 * 3600000),
      reviewedAt:  new Date(daysAgo(30).getTime() + 5 * 3600000),
    },
  });
  await db.componentLog.create({
    data: { maintenanceId: t1.id, part: 'Toner TN-267BK', quantity: 1, pageAtReplacement: 32500 },
  });

  // T2 — REVIEWED (ประมาณ 20 วันที่แล้ว)
  const t2 = await db.maintenanceLog.create({
    data: {
      assetId: printer2.id, dispatcherId: admin.id,
      technicianId: tech1.id, reviewedBy: admin.id,
      issueDetails:  'Drum หมดอายุ',
      symptom:       'พิมพ์มีเส้นดำ',
      repairDetails: 'เปลี่ยน drum unit DR-267',
      totalPageAtRepair: 15000,
      status: 'REVIEWED',
      claimedAt:   daysAgo(20),
      completedAt: new Date(daysAgo(20).getTime() + 4 * 3600000),
      reviewedAt:  daysAgo(19),
    },
  });
  await db.componentLog.create({
    data: { maintenanceId: t2.id, part: 'Drum DR-267', quantity: 1, pageAtReplacement: 15000 },
  });

  // T3 — IN_PROGRESS (2 วันที่แล้ว)
  await db.maintenanceLog.create({
    data: {
      assetId: pc1.id, dispatcherId: admin.id, technicianId: tech2.id,
      issueDetails: 'เครื่องช้ามาก บูทนานกว่า 5 นาที',
      symptom:      'CPU 100%',
      status:       'IN_PROGRESS',
      claimedAt:    daysAgo(2),
    },
  });

  // T4 — OPEN (เปิดวันนี้)
  await db.maintenanceLog.create({
    data: {
      assetId: printer1.id, dispatcherId: admin.id,
      issueDetails: 'กระดาษติด ดึงไม่ออก',
      status:       'OPEN',
    },
  });

  // T5 — COMPLETED รอ Review (2 ชั่วโมงที่แล้ว)
  const t5 = await db.maintenanceLog.create({
    data: {
      assetId: printer2.id, dispatcherId: admin.id, technicianId: tech1.id,
      issueDetails:  'เปลี่ยน toner และทำความสะอาดเครื่อง',
      symptom:       'หมึกหมด + สกปรก',
      repairDetails: 'เปลี่ยน toner + ทำความสะอาด roller',
      totalPageAtRepair: 18200,
      status:       'COMPLETED',
      claimedAt:    new Date(Date.now() - 2 * 3600000),
      completedAt:  new Date(),
    },
  });
  await db.componentLog.create({
    data: { maintenanceId: t5.id, part: 'Toner TN-267BK', quantity: 1, pageAtReplacement: 18200 },
  });

  console.log('   ✅ Maintenance tickets seeded');
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const ctx = await seedBase();
  if (MODE === 'demo') {
    await seedDemo(ctx);
  }

  console.log('');
  console.log('🎉 Seed complete!');
  if (MODE === 'demo') {
    console.log('   Demo accounts:');
    console.log('     Admin      : admin@demo.com  / demo1234');
    console.log('     Technician : tech@demo.com   / demo1234');
    console.log('     Technician : tech2@demo.com  / demo1234');
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
