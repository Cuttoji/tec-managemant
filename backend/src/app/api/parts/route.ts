import { db } from '@/lib/db';
import { handle, ok, err, writeAudit } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';
import { createPartSchema } from '@/lib/schemas';
import { PART_KINDS } from '@/lib/constants';

// GET /api/parts — list parts. Filters: kind, activeOnly, q.
export const GET = handle(async (req: Request) => {
  await requireApiPermission('stock:view', req);
  const sp = new URL(req.url).searchParams;

  const kind = sp.get('kind');
  if (kind !== null && !(PART_KINDS as readonly string[]).includes(kind)) {
    return err('Invalid kind', 400);
  }

  const activeOnly = sp.get('activeOnly');
  if (activeOnly !== null && activeOnly !== 'true' && activeOnly !== 'false') {
    return err('Invalid activeOnly', 400);
  }

  const q = sp.get('q')?.trim();

  const items = await db.part.findMany({
    where: {
      ...(kind ? { kind } : {}),
      ...(activeOnly === 'true' ? { isActive: true } : {}),
      ...(q ? { OR: [{ code: { contains: q } }, { name: { contains: q } }] } : {}),
    },
    orderBy: { code: 'asc' },
  });
  return ok({ items });
});

// POST /api/parts — create a part (stock:manage).
export const POST = handle(async (req: Request) => {
  const { user } = await requireApiPermission('stock:manage', req);
  const body = createPartSchema.parse(await req.json());
  const part = await db.part.create({ data: body });

  await writeAudit({
    userId: Number(user.id),
    action: 'part.create',
    targetType: 'Part',
    targetId: part.id,
    after: part,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(part, 201);
});
