import { writeFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { db } from '@/lib/db';
import { handle, ok, err } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';
import { parseBrAdminXml } from '@/lib/bradminParser';

// P3-9: allow override via env so the path is configurable per environment.
const IMPORT_DIR = process.env.IMPORT_DIR ?? path.join(process.cwd(), 'imports');

async function ensureDir(dir: string) {
  if (!existsSync(dir)) await mkdir(dir, { recursive: true });
}

/** Resolve type from model name */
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
 */
async function runImport(
  devices: any[],
  userId: number,
  logData: { filename: string; filePath: string; parsed: string; unmatchedCount: number },
) {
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

  await db.$transaction(async (tx) => {
    // Create the ImportLog first (inside the transaction).
    await tx.importLog.create({ data: { ...logData, createdBy: userId } });

    for (const d of validDevices) {
      const type       = inferType(d.model);
      const locName    = d.location?.trim() as string | undefined;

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

      const existing = assetMap.get(d.serial);
      if (existing) {
        const toUpdate: any = {};
        if (!existing.assetTag?.trim() && d.node) toUpdate.assetTag  = d.node;
        if (!existing.locationId && locationId)    toUpdate.locationId = locationId;
        if (existing.type !== type)                toUpdate.type       = type;

        if (Object.keys(toUpdate).length > 0) {
          await tx.asset.update({ where: { id: existing.id }, data: toUpdate });
        }
        if (typeof d.pages === 'number' && !Number.isNaN(d.pages)) {
          await tx.pageCounterLog.create({ data: { assetId: existing.id, total: d.pages } });
        }
      } else {
        const created = await tx.asset.create({
          data: { serialNumber: d.serial, assetTag: d.node ?? null, type, locationId, needsReview: true },
        });
        assetMap.set(d.serial, created as any); // prevent duplicate creation on duplicate serials in file
        if (typeof d.pages === 'number' && !Number.isNaN(d.pages)) {
          await tx.pageCounterLog.create({ data: { assetId: created.id, total: d.pages } });
        }
      }
    }
  });
}

// POST /api/import/bradmin  — raw XML body
export const POST = handle(async (req: Request) => {
  const { user } = await requireApiPermission('import:run', req);

  const xml = await req.text();
  if (!xml) return err('Missing XML body', 400);

  await ensureDir(IMPORT_DIR);
  const filename = `bradmin_${Date.now()}.xml`;
  const filePath = path.join(IMPORT_DIR, filename);
  await writeFile(filePath, xml, 'utf8');

  const parsed    = parseBrAdminXml(xml);
  const unmatched = (parsed.devices ?? []).filter((d: any) => !d.serial);

  await runImport(parsed.devices ?? [], Number(user.id), {
    filename,
    filePath,
    parsed:         JSON.stringify(parsed),
    unmatchedCount: unmatched.length,
  });

  return ok({ ok: true, file: filename, parsed, unmatchedCount: unmatched.length });
});
