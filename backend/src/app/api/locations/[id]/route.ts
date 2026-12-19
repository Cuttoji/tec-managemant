import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiAdmin, requireApiPermission } from '@/lib/apiAuth';
import { updateLocationSchema } from '@/lib/schemas';

type Ctx = { params?: Promise<Record<string, string>> };

// PUT /api/locations/[id]
export const PUT = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('location:manage', req);
  const id = await requireIntParam(ctx);

  const body = updateLocationSchema.parse(await req.json());
  const data: { name: string; customerId?: number | null } = { name: body.name.trim() };
  if (body.customerId !== undefined) data.customerId = body.customerId;

  const loc = await db.location.update({
    where: { id: id },
    data,
  });

  await writeAudit({
    userId: Number(user.id), action: 'location.update',
    targetType: 'Location', targetId: id, after: loc,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(loc);
});

// DELETE /api/locations/[id]
export const DELETE = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiAdmin(req);
  const id = await requireIntParam(ctx);

  const count = await db.asset.count({ where: { locationId: id } });
  if (count > 0) {
    return err(`Cannot delete: ${count} asset(s) assigned to this location`, 409);
  }

  await db.location.delete({ where: { id: id } });

  await writeAudit({
    userId: Number(user.id), action: 'location.delete',
    targetType: 'Location', targetId: id,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok({ ok: true });
});
