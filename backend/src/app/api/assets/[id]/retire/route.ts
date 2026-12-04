import { db } from '@/lib/db';
import { handle, ok, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';

type Ctx = { params?: Promise<Record<string, string>> };

// POST /api/assets/[id]/retire
export const POST = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('asset:retire', req);
  const id = await requireIntParam(ctx);

  const asset = await db.asset.update({
    where: { id: id },
    data:  { isActive: false, retiredAt: new Date() },
  });

  await writeAudit({
    userId: Number(user.id), action: 'asset.retire',
    targetType: 'Asset', targetId: asset.id, after: asset,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(asset);
});
