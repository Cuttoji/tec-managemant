import { db } from '@/lib/db';
import { handle, ok, err } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';

// GET /api/stock/low — central-warehouse parts at or below their minimum level.
export const GET = handle(async (req: Request) => {
  await requireApiPermission('stock:view', req);

  const central = await db.stockLocation.findFirst({ where: { type: 'CENTRAL' }, select: { id: true } });
  if (!central) return ok({ items: [] });

  const rows = await db.stockBalance.findMany({
    where: { locationId: central.id, part: { minQty: { not: null } } },
    include: {
      part: { select: { id: true, code: true, name: true, kind: true, unit: true, minQty: true } },
    },
    orderBy: { partId: 'asc' },
  });

  const items = rows
    .filter((b) => b.part.minQty !== null && b.qty <= b.part.minQty)
    .map((b) => ({
      partId:    b.partId,
      qty:       b.qty,
      minQty:    b.part.minQty,
      shortfall: (b.part.minQty ?? 0) - b.qty,
      part:      b.part,
    }));

  return ok({ items });
});
