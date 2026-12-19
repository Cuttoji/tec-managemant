import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam } from '@/lib/apiResponse';
import { requireApiAuth } from '@/lib/apiAuth';

type Ctx = { params?: Promise<Record<string, string>> };

// GET /api/assets/[id]/page-history — full page-counter history, oldest → newest
// (Phase 2.5) — used by the page-count chart on the asset detail page.
export const GET = handle(async (req: Request, ctx: Ctx | undefined) => {
  await requireApiAuth(req);
  const id = await requireIntParam(ctx);

  const asset = await db.asset.findUnique({ where: { id }, select: { id: true } });
  if (!asset) return err('Asset not found', 404);

  const items = await db.pageCounterLog.findMany({
    where: { assetId: id },
    orderBy: { recordedAt: 'asc' },
  });
  return ok({ items });
});
