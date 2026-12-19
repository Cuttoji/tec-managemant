import { db } from '@/lib/db';
import { handle, ok, err, parsePagination } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';
import { STOCK_MOVEMENT_TYPES } from '@/lib/constants';

const MOVEMENT_INCLUDE = {
  part:          { select: { id: true, code: true, name: true, kind: true, unit: true } },
  location:      { select: { id: true, name: true, type: true } },
  createdByUser: { select: { id: true, name: true, email: true } },
} as const;

// GET /api/stock/movements — read-only movement ledger (paginated).
export const GET = handle(async (req: Request) => {
  await requireApiPermission('stock:view', req);
  const sp = new URL(req.url).searchParams;

  const partId = sp.get('partId');
  const locationId = sp.get('locationId');
  const type = sp.get('type');
  const from = sp.get('from');
  const to = sp.get('to');

  if (type !== null && !(STOCK_MOVEMENT_TYPES as readonly string[]).includes(type)) {
    return err('Invalid type', 400);
  }

  const partFilter = partId !== null ? Number(partId) : undefined;
  const locationFilter = locationId !== null ? Number(locationId) : undefined;
  if (partFilter !== undefined && (!Number.isInteger(partFilter) || partFilter <= 0)) {
    return err('Invalid partId', 400);
  }
  if (locationFilter !== undefined && (!Number.isInteger(locationFilter) || locationFilter <= 0)) {
    return err('Invalid locationId', 400);
  }

  const createdAt: Record<string, Date> = {};
  if (from) {
    const d = new Date(from);
    if (Number.isNaN(d.getTime())) return err('Invalid from', 400);
    createdAt.gte = d;
  }
  if (to) {
    const d = new Date(to);
    if (Number.isNaN(d.getTime())) return err('Invalid to', 400);
    createdAt.lte = d;
  }

  const { page, limit, skip } = parsePagination(sp);
  const where = {
    ...(partFilter !== undefined ? { partId: partFilter } : {}),
    ...(locationFilter !== undefined ? { locationId: locationFilter } : {}),
    ...(type ? { type } : {}),
    ...(from || to ? { createdAt } : {}),
  };

  const [items, total] = await Promise.all([
    db.stockMovement.findMany({
      where,
      include: MOVEMENT_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    db.stockMovement.count({ where }),
  ]);

  return ok({ items, total, page, limit });
});
