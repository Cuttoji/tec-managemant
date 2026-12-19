import { writeFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { handle, ok, err } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';
import { parseBrAdminXml } from '@/lib/bradminParser';
import { previewBradminImport, runBradminImport } from '@/lib/bradminImport';
import { bradminImportQuerySchema } from '@/lib/schemas';

// P3-9: allow override via env so the path is configurable per environment.
const IMPORT_DIR = process.env.IMPORT_DIR ?? path.join(process.cwd(), 'imports');

async function ensureDir(dir: string) {
  if (!existsSync(dir)) await mkdir(dir, { recursive: true });
}

// POST /api/import/bradmin  — raw XML body
//   ?preview=1     → analyse + match (no writes)
//   ?recordedAt=…  → override PageCounterLog.recordedAt on commit
export const POST = handle(async (req: Request) => {
  const { user } = await requireApiPermission('import:run', req);

  const sp = new URL(req.url).searchParams;
  const query = bradminImportQuerySchema.parse({
    preview:    sp.get('preview') ?? undefined,
    recordedAt: sp.get('recordedAt') ?? undefined,
  });

  const xml = await req.text();
  if (!xml) return err('Missing XML body', 400);

  const parsed  = parseBrAdminXml(xml);
  const devices = parsed.devices ?? [];

  if (query.preview === '1' || query.preview === 'true') {
    return ok(await previewBradminImport(devices));
  }

  await ensureDir(IMPORT_DIR);
  const filename = `bradmin_${Date.now()}.xml`;
  const filePath = path.join(IMPORT_DIR, filename);
  await writeFile(filePath, xml, 'utf8');

  const unmatched = devices.filter((d) => !d.serial);
  await runBradminImport(devices, Number(user.id), {
    filename,
    filePath,
    parsed:         JSON.stringify(parsed),
    unmatchedCount: unmatched.length,
  }, {
    recordedAt: query.recordedAt ? new Date(query.recordedAt) : undefined,
  });

  return ok({ ok: true, file: filename, parsed, unmatchedCount: unmatched.length });
});
