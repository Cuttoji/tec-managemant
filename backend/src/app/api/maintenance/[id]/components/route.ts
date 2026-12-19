import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiAuth, requireApiPermission } from '@/lib/apiAuth';
import { addComponentSchema } from '@/lib/schemas';

type Ctx = { params?: Promise<Record<string, string>> };

// GET /api/maintenance/[id]/components
export const GET = handle(async (req: Request, ctx: Ctx | undefined) => {
  await requireApiAuth(req);
  const id = await requireIntParam(ctx);

  const exists = await db.maintenanceLog.findUnique({ where: { id: id } });
  if (!exists) return err('Maintenance log not found', 404);

  const items = await db.componentLog.findMany({ where: { maintenanceId: id } });
  return ok({ items });
});

// POST /api/maintenance/[id]/components
export const POST = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('maintenance:edit', req);
  const id = await requireIntParam(ctx);

  const body = addComponentSchema.parse(await req.json());

  const exists = await db.maintenanceLog.findUnique({ where: { id: id } });
  if (!exists) return err('Maintenance log not found', 404);

  const component = await db.componentLog.create({
    data: { maintenanceId: id, part: body.part.trim(), quantity: body.quantity },
  });

  await writeAudit({
    userId: Number(user.id),
    action: 'maintenance.component.add',
    targetType: 'MaintenanceLog',
    targetId: id,
    after: component,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(component, 201);
});
