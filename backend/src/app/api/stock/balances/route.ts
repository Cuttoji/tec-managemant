import { db } from '@/lib/db';
import { handle, ok, err } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';

const BALANCE_INCLUDE = {
  part:     { select: { id: true, code: true, name: true, kind: true, unit: true, minQty: true } },
  location: { select: { id: true, name: true, type: true } },
} as const;

// GET /api/stock/balances — balances per location. Filters: locationId, partId, low.
export const GET = handle(async (req: Request) => {
  await requireApiPermission('stock:view', req);
  const sp = new URL(req.url).searchParams;

  const locationId = sp.get('locationId');
  const partId = sp.get('partId');
  const low = sp.get('low');

  const locationFilter = locationId !== null ? Number(locationId) : undefined;
  const partFilter = partId !== null ? Number(partId) : undefined;
  if (locationFilter !== undefined && (!Number.isInteger(locationFilter) || locationFilter <= 0)) {
    return err('Invalid locationId', 400);
  }
  if (partFilter !== undefined && (!Number.isInteger(partFilter) || partFilter <= 0)) {
    return err('Invalid partId', 400);
  }
  if (low !== null && low !== 'true' && low !== 'false' && low !== '1' && low !== '0') {
    return err('Invalid low', 400);
  }

  const onlyLow = low === 'true' || low === '1';

  const rows = await db.stockBalance.findMany({
    where: {
      ...(locationFilter !== undefined ? { locationId: locationFilter } : {}),
      ...(partFilter !== undefined ? { partId: partFilter } : {}),
      ...(onlyLow ? { part: { minQty: { not: null } } } : {}),
    },
    include: BALANCE_INCLUDE,
    orderBy: [{ locationId: 'asc' }, { partId: 'asc' }],
  });

  const items = rows
    .map((b) => ({
      ...b,
      isLow: b.part.minQty !== null && b.qty <= b.part.minQty,
    }))
    .filter((b) => (onlyLow ? b.isLow : true));

  return ok({ items });
});
