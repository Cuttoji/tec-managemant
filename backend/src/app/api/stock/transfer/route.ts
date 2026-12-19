import { db } from '@/lib/db';
import { handle, ok, err, writeAudit } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';
import { stockTransferSchema } from '@/lib/schemas';
import { transferStock } from '@/lib/stock';

// POST /api/stock/transfer — move stock between locations (stock:manage).
export const POST = handle(async (req: Request) => {
  const { user } = await requireApiPermission('stock:manage', req);
  const body = stockTransferSchema.parse(await req.json());

  const locations = await db.stockLocation.findMany({
    where: { id: { in: [body.fromLocationId, body.toLocationId] } },
    select: { id: true },
  });
  if (locations.length !== 2) return err('Stock location not found', 404);

  const result = await db.$transaction((tx) =>
    transferStock(tx, { ...body, createdBy: Number(user.id) }),
  );

  await writeAudit({
    userId: Number(user.id),
    action: 'stock.transfer',
    targetType: 'StockMovement',
    targetId: result.out.id,
    after: {
      partId: body.partId,
      fromLocationId: body.fromLocationId,
      toLocationId: body.toLocationId,
      qty: body.qty,
      transferGroupId: result.transferGroupId,
    },
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(result, 201);
});
