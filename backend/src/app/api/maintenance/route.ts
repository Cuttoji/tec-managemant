import { db } from '@/lib/db';
import { handle, ok, err, parsePagination, writeAudit } from '@/lib/apiResponse';
import { requireApiAuth, requireApiAdmin } from '@/lib/apiAuth';
import { createMaintenanceSchema } from '@/lib/schemas';
import { MAINTENANCE_INCLUDE_FULL } from '@/lib/constants';

// GET /api/maintenance
export const GET = handle(async (req: Request) => {
  await requireApiAuth(req);

  const sp = new URL(req.url).searchParams;
  const { page, limit, skip } = parsePagination(sp);

  const where: any = {};

  const statusParam = sp.get('status');
  if (statusParam) {
    const VALID_STATUSES = ['OPEN', 'IN_PROGRESS', 'COMPLETED', 'REVIEWED'];
    if (!VALID_STATUSES.includes(statusParam)) {
      return err(`status must be one of: ${VALID_STATUSES.join(', ')}`, 400);
    }
    where.status = statusParam;
  }

  const dateFrom = sp.get('dateFrom');
  const dateTo   = sp.get('dateTo');
  if (dateFrom || dateTo) {
    where.createdAt = {};
    if (dateFrom) {
      const d = new Date(dateFrom);
      if (isNaN(d.getTime())) return err('Invalid dateFrom', 400);
      where.createdAt.gte = d;
    }
    if (dateTo) {
      const d = new Date(dateTo + 'T23:59:59Z');
      if (isNaN(d.getTime())) return err('Invalid dateTo', 400);
      where.createdAt.lte = d;
    }
  }

  const assetFilter: { customerId?: number; contractId?: number } = {};
  for (const field of ['customerId', 'contractId'] as const) {
    const rawId = sp.get(field);
    if (rawId !== null) {
      const id = Number(rawId);
      if (!Number.isInteger(id) || id <= 0) return err(`Invalid ${field}`, 400);
      assetFilter[field] = id;
    }
  }
  if (Object.keys(assetFilter).length > 0) where.asset = assetFilter;

  const [items, total] = await Promise.all([
    db.maintenanceLog.findMany({
      where, skip, take: limit,
      orderBy: { createdAt: 'desc' },
      include: MAINTENANCE_INCLUDE_FULL,
    }),
    db.maintenanceLog.count({ where }),
  ]);

  return ok({ items, total, page, limit });
});

// POST /api/maintenance
export const POST = handle(async (req: Request) => {
  const { user } = await requireApiAdmin(req);
  const body = createMaintenanceSchema.parse(await req.json());

  const partsRequested = body.partsRequested ?? null;
  const issueDetailsWithParts = partsRequested
    ? `อะไหล่เบิก: ${partsRequested}\n\nอาการเสีย: ${body.issueDetails}`
    : body.issueDetails;

  const m = await db.maintenanceLog.create({
    data: {
      assetId:      body.assetId,
      issueDetails: issueDetailsWithParts,
      requesterName: body.requesterName ?? null,
      requesterContact: body.requesterContact ?? null,
      dispatcherId: Number(user.id),
      status:       'OPEN',
    },
  });

  await writeAudit({
    userId: Number(user.id), action: 'maintenance.create',
    targetType: 'MaintenanceLog', targetId: m.id, after: m,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(m, 201);
});
