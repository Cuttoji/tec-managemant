import { db } from '@/lib/db';
import { handle, ok, err, writeAudit } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';
import { stockReceiveSchema } from '@/lib/schemas';
import { receiveStock } from '@/lib/stock';

// POST /api/stock/receive — receive stock into a location (stock:manage).
export const POST = handle(async (req: Request) => {
  const { user } = await requireApiPermission('stock:manage', req);
  const body = stockReceiveSchema.parse(await req.json());

  const location = await db.stockLocation.findUnique({ where: { id: body.locationId }, select: { id: true } });
  if (!location) return err('Stock location not found', 404);

  const result = await db.$transaction((tx) =>
    receiveStock(tx, { ...body, createdBy: Number(user.id) }),
  );

  await writeAudit({
    userId: Number(user.id),
    action: 'stock.receive',
    targetType: 'StockMovement',
    targetId: result.movement.id,
    after: { partId: body.partId, locationId: body.locationId, qty: body.qty, unitCost: body.unitCost ?? null },
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(result, 201);
});
