import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam } from '@/lib/apiResponse';
import { requireApiAuth } from '@/lib/apiAuth';

type Ctx = { params?: Promise<Record<string, string>> };

// GET /api/maintenance/[id]/history
export const GET = handle(async (req: Request, ctx: Ctx | undefined) => {
  await requireApiAuth(req);
  const id = await requireIntParam(ctx);

  const maintenance = await db.maintenanceLog.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!maintenance) return err('Maintenance log not found', 404);

  const items = await db.auditLog.findMany({
    where: { targetType: 'MaintenanceLog', targetId: id },
    include: {
      user: { select: { id: true, name: true, email: true, role: true } },
    },
    orderBy: { createdAt: 'asc' },
  });

  return ok({ items });
});
