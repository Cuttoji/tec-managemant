import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';
import { MAINTENANCE_INCLUDE_FULL } from '@/lib/constants';

type Ctx = { params?: Promise<Record<string, string>> };

// POST /api/maintenance/[id]/claim
export const POST = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('maintenance:claim', req);
  const id = await requireIntParam(ctx);

  const result = await db.maintenanceLog.updateMany({
    where: { id: id, technicianId: null, status: 'OPEN' },
    data:  { technicianId: Number(user.id), status: 'IN_PROGRESS', claimedAt: new Date() },
  });

  if (result.count === 0) {
    return err('งานนี้ถูกรับไปแล้ว หรือไม่อยู่ในสถานะที่รับได้', 409);
  }

  const updated = await db.maintenanceLog.findUnique({
    where: { id: id }, include: MAINTENANCE_INCLUDE_FULL,
  });

  await writeAudit({
    userId: Number(user.id), action: 'maintenance.claim',
    targetType: 'MaintenanceLog', targetId: id, after: updated,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(updated);
});
