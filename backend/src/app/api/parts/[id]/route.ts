import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';
import { updatePartSchema } from '@/lib/schemas';

type Ctx = { params?: Promise<Record<string, string>> };

// GET /api/parts/[id]
export const GET = handle(async (req: Request, ctx: Ctx | undefined) => {
  await requireApiPermission('stock:view', req);
  const id = await requireIntParam(ctx);
  const part = await db.part.findUnique({
    where: { id },
    include: {
      balances: { include: { location: { select: { id: true, name: true, type: true } } } },
    },
  });
  if (!part) return err('Part not found', 404);
  return ok(part);
});

// PATCH /api/parts/[id]
export const PATCH = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('stock:manage', req);
  const id = await requireIntParam(ctx);
  const body = updatePartSchema.parse(await req.json());
  if (Object.keys(body).length === 0) return err('At least one field is required', 400);

  const before = await db.part.findUnique({ where: { id } });
  if (!before) return err('Part not found', 404);
  const part = await db.part.update({ where: { id }, data: body });

  await writeAudit({
    userId: Number(user.id), action: 'part.update', targetType: 'Part', targetId: id,
    before, after: part,
    ip: req.headers.get('x-forwarded-for'), userAgent: req.headers.get('user-agent'),
  });
  return ok(part);
});

// DELETE /api/parts/[id] — blocked once the part has any balance or movement.
export const DELETE = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('stock:manage', req);
  const id = await requireIntParam(ctx);

  const part = await db.part.findUnique({
    where: { id },
    include: { _count: { select: { balances: true, movements: true } } },
  });
  if (!part) return err('Part not found', 404);

  const { balances, movements } = part._count;
  if (balances > 0 || movements > 0) {
    return err('Cannot delete a part that has stock balances or movements', 409);
  }

  await db.part.delete({ where: { id } });
  await writeAudit({
    userId: Number(user.id), action: 'part.delete', targetType: 'Part', targetId: id,
    before: part,
    ip: req.headers.get('x-forwarded-for'), userAgent: req.headers.get('user-agent'),
  });
  return ok({ deleted: true });
});
