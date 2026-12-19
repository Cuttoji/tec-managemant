import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiPermission, requireApiAdmin } from '@/lib/apiAuth';
import { createPageCounterSchema } from '@/lib/schemas';
import { normalizePageCounterSplit, isBackdated, splitOf } from '@/lib/pageCounter';

type Ctx = { params?: Promise<Record<string, string>> };

// POST /api/assets/[id]/page-counters — manual page-counter entry (Phase 2.4)
//   permission: maintenance:complete
//   backdated recordedAt → ADMIN only (+ audit), and the ≥ latest check is skipped
export const POST = handle(async (req: Request, ctx: Ctx | undefined) => {
  const id = await requireIntParam(ctx);
  const body = createPageCounterSchema.parse(await req.json());

  const asset = await db.asset.findUnique({ where: { id }, select: { id: true } });
  if (!asset) return err('Asset not found', 404);

  const recordedAt = body.recordedAt ? new Date(body.recordedAt) : new Date();
  const backdated = isBackdated(recordedAt);

  const { user } = backdated
    ? await requireApiAdmin(req)
    : await requireApiPermission('maintenance:complete', req);

  const split = normalizePageCounterSplit(body.total, body.totalBw, body.totalColor);

  // Forward entries must not drop below the latest reading (guards typos).
  if (!backdated) {
    const latest = await db.pageCounterLog.findFirst({
      where: { assetId: id },
      orderBy: { recordedAt: 'desc' },
    });
    if (latest) {
      const prev = splitOf(latest);
      const issues: { field: string; message: string }[] = [];
      if (body.total < prev.total)
        issues.push({ field: 'total', message: `total must be >= ${prev.total}` });
      if (split.totalBw < prev.totalBw)
        issues.push({ field: 'totalBw', message: `totalBw must be >= ${prev.totalBw}` });
      if (split.totalColor < prev.totalColor)
        issues.push({ field: 'totalColor', message: `totalColor must be >= ${prev.totalColor}` });
      if (issues.length > 0) {
        return NextResponse.json(
          { error: 'Page counter is lower than the latest reading', issues },
          { status: 400 },
        );
      }
    }
  }

  const created = await db.pageCounterLog.create({
    data: {
      assetId: id,
      total: body.total,
      totalBw: split.totalBw,
      totalColor: split.totalColor,
      maintenanceId: body.maintenanceId ?? null,
      source: 'MANUAL',
      recordedAt,
    },
  });

  // Backdated entries are a retroactive correction → always audited.
  if (backdated) {
    await writeAudit({
      userId: Number(user.id),
      action: 'pageCounter.create.backdated',
      targetType: 'PageCounterLog',
      targetId: created.id,
      after: created,
      ip: req.headers.get('x-forwarded-for'),
      userAgent: req.headers.get('user-agent'),
    });
  }

  return ok(created, 201);
});
