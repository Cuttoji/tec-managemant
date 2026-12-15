import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';

type Ctx = { params?: Promise<Record<string, string>> };

// POST /api/assets/[id]/approve
export const POST = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('asset:approve', req);
  const id = await requireIntParam(ctx);

  const existing = await db.asset.findUnique({ where: { id: id } });
  if (!existing) return err('Asset not found', 404);
  if (!existing.needsReview) return err('Asset is not pending review', 409);

  const asset = await db.asset.update({
    where: { id: id },
    data: {
      needsReview: false,
      isActive:    true,
      approvedBy:  Number(user.id),
      approvedAt:  new Date(),
      rejectedBy:  null,
      rejectedAt:  null,
    },
  });

  await writeAudit({
    userId: Number(user.id), action: 'asset.approve',
    targetType: 'Asset', targetId: asset.id, after: asset,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(asset);
});
