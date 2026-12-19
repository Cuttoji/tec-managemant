import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiAdmin } from '@/lib/apiAuth';
import { updatePageCounterSchema } from '@/lib/schemas';
import { normalizePageCounterSplit } from '@/lib/pageCounter';

type Ctx = { params?: Promise<Record<string, string>> };

// PATCH /api/assets/[id]/page-counters/[counterId] — retroactive correction.
// Phase 2.4: ADMIN only + audit (a past reading may be edited/deleted).
export const PATCH = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiAdmin(req);
  const id        = await requireIntParam(ctx);
  const counterId = await requireIntParam(ctx, 'counterId');
  const body      = updatePageCounterSchema.parse(await req.json());

  const before = await db.pageCounterLog.findFirst({ where: { id: counterId, assetId: id } });
  if (!before) return err('Page counter not found', 404);

  const mergedTotal = body.total ?? before.total;
  // Keep the previous colour share when only `total` is changed; when an explicit
  // split is supplied it must add up to the total.
  const split = body.totalBw !== undefined || body.totalColor !== undefined
    ? normalizePageCounterSplit(mergedTotal, body.totalBw, body.totalColor)
    : normalizePageCounterSplit(mergedTotal, undefined, before.totalColor ?? 0);

  const after = await db.pageCounterLog.update({
    where: { id: counterId },
    data: {
      total:      mergedTotal,
      totalBw:    split.totalBw,
      totalColor: split.totalColor,
      ...(body.recordedAt !== undefined ? { recordedAt: new Date(body.recordedAt) } : {}),
      ...(body.maintenanceId !== undefined ? { maintenanceId: body.maintenanceId ?? null } : {}),
    },
  });

  await writeAudit({
    userId: Number(user.id),
    action: 'pageCounter.update',
    targetType: 'PageCounterLog',
    targetId: counterId,
    before,
    after,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(after);
});

// DELETE /api/assets/[id]/page-counters/[counterId] — ADMIN only + audit
export const DELETE = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiAdmin(req);
  const id        = await requireIntParam(ctx);
  const counterId = await requireIntParam(ctx, 'counterId');

  const before = await db.pageCounterLog.findFirst({ where: { id: counterId, assetId: id } });
  if (!before) return err('Page counter not found', 404);

  await db.pageCounterLog.delete({ where: { id: counterId } });

  await writeAudit({
    userId: Number(user.id),
    action: 'pageCounter.delete',
    targetType: 'PageCounterLog',
    targetId: counterId,
    before,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok({ deleted: true });
});
