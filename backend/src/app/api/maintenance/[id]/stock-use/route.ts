import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiAuth } from '@/lib/apiAuth';
import { stockUseSchema } from '@/lib/schemas';
import { useStockForJob } from '@/lib/stock';

type Ctx = { params?: Promise<Record<string, string>> };

// POST /api/maintenance/[id]/stock-use — deduct parts from stock for use in a job (JOB_USE).
// Allowed when the caller has stock:manage (any job), OR maintenance:complete AND is the
// technician assigned to the job.
export const POST = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiAuth(req);
  const id = await requireIntParam(ctx);
  const body = stockUseSchema.parse(await req.json());

  const hasStockManage = user.permissions.includes('stock:manage');
  const hasMaintenanceComplete = user.permissions.includes('maintenance:complete');

  const maintenance = await db.maintenanceLog.findUnique({
    where: { id },
    select: { id: true, status: true, technicianId: true },
  });
  if (!maintenance) return err('Maintenance job not found', 404);
  if (!['OPEN', 'IN_PROGRESS'].includes(maintenance.status)) {
    return err('ไม่สามารถเบิกของสำหรับงานนี้ได้ (งานปิดไปแล้ว)', 409);
  }

  if (!hasStockManage) {
    if (!hasMaintenanceComplete) {
      return err('Permission denied: stock:manage or maintenance:complete', 403);
    }
    if (maintenance.technicianId !== null && Number(maintenance.technicianId) !== Number(user.id)) {
      return err('คุณไม่ใช่ช่างผู้รับงานนี้ จึงเบิกของสำหรับงานนี้ไม่ได้', 403);
    }
  }

  const result = await db.$transaction((tx) =>
    useStockForJob(tx, { ...body, maintenanceId: id, createdBy: Number(user.id) }),
  );

  await writeAudit({
    userId: Number(user.id),
    action: 'maintenance.stock.use',
    targetType: 'MaintenanceLog',
    targetId: id,
    after: { partId: body.partId, locationId: body.locationId, qty: body.qty, reason: body.reason ?? null },
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(result, 201);
});
