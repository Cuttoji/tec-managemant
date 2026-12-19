import { describe, it, expect, vi, beforeEach } from 'vitest';

// ─── Mocks ────────────────────────────────────────────────────────────────────
const mocks = vi.hoisted(() => {
  const tx = {
    importLog:      { create: vi.fn() },
    location:       { create: vi.fn() },
    asset:          { create: vi.fn(), update: vi.fn() },
    pageCounterLog: { create: vi.fn() },
  };
  return {
    tx,
    db: {
      asset:          { findMany: vi.fn() },
      location:       { findMany: vi.fn() },
      pageCounterLog: { findMany: vi.fn() },
      $transaction:   vi.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
    },
  };
});

vi.mock('@/lib/db', () => ({ db: mocks.db }));

import { previewBradminImport, runBradminImport, BRADMIN_IMPORT_SOURCE } from '@/lib/bradminImport';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.db.location.findMany.mockResolvedValue([]);
  mocks.db.pageCounterLog.findMany.mockResolvedValue([]);
  mocks.tx.importLog.create.mockResolvedValue({});
  mocks.tx.pageCounterLog.create.mockResolvedValue({});
});

describe('previewBradminImport', () => {
  it('matches by serial, lists unmatched devices and flags decreases', async () => {
    mocks.db.asset.findMany.mockResolvedValue([
      { id: 1, serialNumber: 'S1', assetTag: 'A1', model: 'HL-L', location: { name: 'Room 1' } },
      { id: 2, serialNumber: 'S2', assetTag: null, model: null, location: null },
    ]);
    // S1 last reading was 1200 — the new 1000 is a decrease.
    mocks.db.pageCounterLog.findMany.mockResolvedValue([
      { assetId: 1, total: 1200, totalBw: 900, totalColor: 300 },
    ]);

    const preview = await previewBradminImport([
      { serial: 'S1', pages: 1000, pagesBw: 700, pagesColor: 300 },
      { serial: 'S2', pages: 50 },
      { serial: 'S3', pages: 10, model: 'New' },
      { node: 'no-serial' },
    ]);

    expect(preview.total).toBe(3);          // rows that carry a serial
    expect(preview.noSerial).toBe(1);       // rows without a serial
    expect(preview.matched).toHaveLength(2);
    expect(preview.unmatched).toHaveLength(1);
    expect(preview.unmatched[0].serial).toBe('S3');
    expect(preview.decreases).toHaveLength(1);
    expect(preview.decreases[0]).toMatchObject({ serial: 'S1', previousTotal: 1200, pages: 1000 });
  });
});

describe('runBradminImport', () => {
  it('tags created counters as BRADMIN_IMPORT and honours recordedAt', async () => {
    mocks.db.asset.findMany.mockResolvedValue([
      { id: 1, serialNumber: 'S1', assetTag: 'A1', locationId: null, type: 'PRINTER' },
    ]);
    const recordedAt = new Date('2026-02-01T00:00:00.000Z');

    await runBradminImport(
      [{ serial: 'S1', node: 'N1', pages: 1000, pagesBw: 700, pagesColor: 300 }],
      5,
      { filename: 'f.csv', filePath: '/imports/f.csv', parsed: '{}', unmatchedCount: 0 },
      { recordedAt },
    );

    expect(mocks.tx.importLog.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ createdBy: 5 }) }),
    );
    const counter = mocks.tx.pageCounterLog.create.mock.calls[0][0].data;
    expect(counter).toMatchObject({
      assetId: 1,
      total: 1000,
      totalBw: 700,
      totalColor: 300,
      source: BRADMIN_IMPORT_SOURCE,
      recordedAt,
    });
  });

  it('treats a total-only reading as all black/white', async () => {
    mocks.db.asset.findMany.mockResolvedValue([
      { id: 2, serialNumber: 'S2', assetTag: null, locationId: null, type: 'PRINTER' },
    ]);

    await runBradminImport(
      [{ serial: 'S2', pages: 500 }],
      5,
      { filename: 'f.csv', filePath: '/imports/f.csv', parsed: '{}', unmatchedCount: 0 },
    );

    const counter = mocks.tx.pageCounterLog.create.mock.calls[0][0].data;
    expect(counter).toMatchObject({ total: 500, totalBw: 500, totalColor: 0 });
  });
});
