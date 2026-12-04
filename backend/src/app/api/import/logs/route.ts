import { db } from '@/lib/db';
import { handle, ok, parsePagination } from '@/lib/apiResponse';
import { requireApiAdmin } from '@/lib/apiAuth';

// GET /api/import/logs
export const GET = handle(async (req: Request) => {
  await requireApiAdmin(req);

  const sp = new URL(req.url).searchParams;
  const { page, limit, skip } = parsePagination(sp);

  const [items, total] = await Promise.all([
    db.importLog.findMany({ skip, take: limit, orderBy: { id: 'desc' } }),
    db.importLog.count(),
  ]);

  return ok({ items, total, page, limit });
});
