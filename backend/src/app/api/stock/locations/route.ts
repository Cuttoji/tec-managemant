import { db } from '@/lib/db';
import { handle, ok, err, writeAudit } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';
import { createStockLocationSchema } from '@/lib/schemas';
import { STOCK_LOCATION_TYPES } from '@/lib/constants';

const LOCATION_INCLUDE = {
  user: { select: { id: true, name: true, email: true } },
} as const;

// GET /api/stock/locations — list stock locations. Filter: type.
export const GET = handle(async (req: Request) => {
  await requireApiPermission('stock:view', req);
  const sp = new URL(req.url).searchParams;

  const type = sp.get('type');
  if (type !== null && !(STOCK_LOCATION_TYPES as readonly string[]).includes(type)) {
    return err('Invalid type', 400);
  }

  const items = await db.stockLocation.findMany({
    where: type ? { type } : undefined,
    include: LOCATION_INCLUDE,
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
  });
  return ok({ items });
});

// POST /api/stock/locations — create a technician's storage (stock:manage).
export const POST = handle(async (req: Request) => {
  const { user } = await requireApiPermission('stock:manage', req);
  const body = createStockLocationSchema.parse(await req.json());

  const target = await db.user.findUnique({ where: { id: body.userId }, select: { id: true } });
  if (!target) return err('User not found', 404);

  const location = await db.stockLocation.create({
    data: { name: body.name, type: 'TECHNICIAN', userId: body.userId },
    include: LOCATION_INCLUDE,
  });

  await writeAudit({
    userId: Number(user.id),
    action: 'stockLocation.create',
    targetType: 'StockLocation',
    targetId: location.id,
    after: location,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(location, 201);
});
