/**
 * bradminImport.ts — shared matching / preview / commit logic for BRAdmin files.
 *
 * Used by POST /api/import/bradmin (XML) and POST /api/import/bradmin/csv (CSV)
 * so the two routes share one implementation (Phase 2.3).
 */
import { db } from '@/lib/db';

export const BRADMIN_IMPORT_SOURCE = 'BRADMIN_IMPORT';

/** A single device parsed from a BRAdmin file (CSV or XML). */
export interface BradminDevice {
  serial?: string | null;
  node?: string | null;
  model?: string | null;
  location?: string | null;
  ip?: string | null;
  mac?: string | null;
  pages?: number | null;
  pagesBw?: number | null;
  pagesColor?: number | null;
  raw?: unknown;
}

export interface MatchedDevice {
  serial: string;
  assetId: number;
  assetTag: string | null;
  model: string | null;
  location: string | null;
  pages: number | null;
  pagesBw: number | null;
  pagesColor: number | null;
  previousTotal: number | null;
  previousBw: number | null;
  previousColor: number | null;
  /** true when the new total is lower than the last recorded total */
  isDecrease: boolean;
  /** true when totalBw + totalColor !== total for a colour device */
  isMismatch: boolean;
}

export interface UnmatchedDevice {
  serial: string;
  model: string | null;
  location: string | null;
  pages: number | null;
}

export interface ImportPreview {
  ok: true;
  preview: true;
  /** number of devices that carry a serial */
  total: number;
  matched: MatchedDevice[];
  unmatched: UnmatchedDevice[];
  /** subset of `matched` whose total decreased */
  decreases: MatchedDevice[];
  /** subset of `matched` whose colour + mono totals do not add up */
  mismatches: MatchedDevice[];
  /** number of parsed rows without a serial (cannot be matched) */
  noSerial: number;
}

function numOrNull(v: unknown): number | null {
  return typeof v === 'number' && !Number.isNaN(v) ? v : null;
}

/** Compute the counter row values for a device (BW/Color split + total). */
function counterData(
  assetId: number,
  d: BradminDevice,
  recordedAt?: Date,
): {
  assetId: number;
  total: number;
  totalBw: number | null;
  totalColor: number;
  source: string;
  recordedAt?: Date;
} {
  const total = d.pages as number;
  const totalColor = numOrNull(d.pagesColor) ?? 0;
  const totalBw = numOrNull(d.pagesBw) ?? (total != null ? total - totalColor : null);
  return {
    assetId,
    total,
    totalBw,
    totalColor,
    source: BRADMIN_IMPORT_SOURCE,
    ...(recordedAt ? { recordedAt } : {}),
  };
}

/**
 * Match parsed devices against assets (by serial) and compare page counts with
 * the latest recorded counter — without writing anything.
 */
export async function previewBradminImport(devices: BradminDevice[]): Promise<ImportPreview> {
  const valid = devices.filter((d) => d.serial);
  const serials = [...new Set(valid.map((d) => d.serial as string))];

  const assets = serials.length
    ? await db.asset.findMany({
        where: { serialNumber: { in: serials } },
        include: { location: true },
      })
    : [];
  const assetBySerial = new Map(assets.map((a) => [a.serialNumber!, a]));

  // Latest counter per matched asset — one query, keep the newest per assetId.
  const assetIds = assets.map((a) => a.id);
  const counters = assetIds.length
    ? await db.pageCounterLog.findMany({
        where: { assetId: { in: assetIds } },
        orderBy: { recordedAt: 'desc' },
      })
    : [];
  const latest = new Map<number, (typeof counters)[number]>();
  for (const c of counters) if (!latest.has(c.assetId)) latest.set(c.assetId, c);

  const matched: MatchedDevice[] = [];
  const unmatched: UnmatchedDevice[] = [];

  for (const d of valid) {
    const serial = d.serial as string;
    const pages = numOrNull(d.pages);
    const pagesBw = numOrNull(d.pagesBw);
    const pagesColor = numOrNull(d.pagesColor);
    const asset = assetBySerial.get(serial);

    if (!asset) {
      unmatched.push({
        serial,
        model: d.model ?? null,
        location: d.location?.trim() || null,
        pages,
      });
      continue;
    }

    const prev = latest.get(asset.id);
    const previousTotal = prev?.total ?? null;
    matched.push({
      serial,
      assetId: asset.id,
      assetTag: asset.assetTag ?? null,
      model: d.model ?? asset.model ?? null,
      location: d.location?.trim() || asset.location?.name || null,
      pages,
      pagesBw,
      pagesColor,
      previousTotal,
      previousBw: prev?.totalBw ?? null,
      previousColor: prev?.totalColor ?? null,
      isDecrease: pages != null && previousTotal != null && pages < previousTotal,
      isMismatch: pagesColor != null && pagesBw != null && pages != null
        && pagesColor + pagesBw !== pages,
    });
  }

  return {
    ok: true,
    preview: true,
    total: valid.length,
    matched,
    unmatched,
    decreases: matched.filter((m) => m.isDecrease),
    mismatches: matched.filter((m) => m.isMismatch),
    noSerial: devices.length - valid.length,
  };
}

export interface BradminImportLogData {
  filename: string;
  filePath: string | null;
  parsed: string;
  unmatchedCount: number;
}

export interface BradminImportOptions {
  /** Override the recordedAt of every created PageCounterLog row. */
  recordedAt?: Date;
}

/** Resolve type from model name. */
function inferType(model?: string | null): 'PRINTER' | 'COMPUTER' {
  return model && (model.toLowerCase().includes('printer') || model.toLowerCase().includes('brother'))
    ? 'PRINTER'
    : 'COMPUTER';
}

/**
 * Upsert devices from a parsed BRAdmin import.
 *
 * P3-8: batch-load all locations and serials up front to eliminate N+1 queries.
 * P2-5: wrapped in a Prisma interactive transaction so a mid-loop failure rolls
 *        back every write; the ImportLog is included in the same transaction.
 * Phase 2.3: PageCounterLog rows are tagged `BRADMIN_IMPORT` and carry the
 *            black/white + colour split; `recordedAt` can be supplied by caller.
 */
export async function runBradminImport(
  devices: BradminDevice[],
  userId: number,
  logData: BradminImportLogData,
  options: BradminImportOptions = {},
): Promise<void> {
  const recordedAt = options.recordedAt;
  const validDevices = devices.filter((d) => d.serial);

  // --- batch prefetch -------------------------------------------------------
  const locationNames = [...new Set(
    validDevices.map((d) => d.location?.trim()).filter(Boolean) as string[],
  )];
  const serials = validDevices.map((d) => d.serial as string);

  const [existingLocations, existingAssets] = await Promise.all([
    db.location.findMany({ where: { name: { in: locationNames } } }),
    db.asset.findMany({ where: { serialNumber: { in: serials } } }),
  ]);

  const locationMap = new Map(existingLocations.map((l) => [l.name, l.id]));
  const assetMap    = new Map(existingAssets.map((a) => [a.serialNumber!, a]));
  // --------------------------------------------------------------------------

  const hasCount = (d: BradminDevice) =>
    typeof d.pages === 'number' && !Number.isNaN(d.pages);

  await db.$transaction(async (tx) => {
    // Create the ImportLog first (inside the transaction).
    await tx.importLog.create({ data: { ...logData, createdBy: userId } });

    for (const d of validDevices) {
      const serial  = d.serial as string;
      const type    = inferType(d.model);
      const locName = d.location?.trim() as string | undefined;

      // Resolve locationId — create new location inside tx if missing.
      let locationId: number | null = null;
      if (locName) {
        if (locationMap.has(locName)) {
          locationId = locationMap.get(locName)!;
        } else {
          const created = await tx.location.create({ data: { name: locName } });
          locationMap.set(locName, created.id); // cache for subsequent devices
          locationId = created.id;
        }
      }

      const existing = assetMap.get(serial);
      if (existing) {
        const toUpdate: Record<string, unknown> = {};
        if (!existing.assetTag?.trim() && d.node) toUpdate.assetTag  = d.node;
        if (!existing.locationId && locationId)    toUpdate.locationId = locationId;
        if (existing.type !== type)                toUpdate.type       = type;

        if (Object.keys(toUpdate).length > 0) {
          await tx.asset.update({ where: { id: existing.id }, data: toUpdate });
        }
        if (hasCount(d)) {
          await tx.pageCounterLog.create({
            data: counterData(existing.id, d, recordedAt),
          });
        }
      } else {
        const created = await tx.asset.create({
          data: { serialNumber: serial, assetTag: d.node ?? null, type, locationId, needsReview: true },
        });
        assetMap.set(serial, created as unknown as (typeof existingAssets)[number]);
        if (hasCount(d)) {
          await tx.pageCounterLog.create({
            data: counterData(created.id, d, recordedAt),
          });
        }
      }
    }
  });
}
