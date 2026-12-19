import { db } from '@/lib/db';
import { handle, ok, err, writeAudit } from '@/lib/apiResponse';
import { requireApiAuth, requireApiPermission } from '@/lib/apiAuth';
import { createCustomerSchema } from '@/lib/schemas';

// GET /api/customers — readable by authenticated users; activeOnly is for selectors.
export const GET = handle(async (req: Request) => {
  await requireApiAuth(req);
  const sp = new URL(req.url).searchParams;
  const activeOnly = sp.get('activeOnly');
  if (activeOnly !== null && activeOnly !== 'true' && activeOnly !== 'false') {
    return err('Invalid activeOnly', 400);
  }

  const items = await db.customer.findMany({
    where: activeOnly === 'true' ? { isActive: true } : undefined,
    include: { _count: { select: { assets: true, contracts: true, locations: true } } },
    orderBy: { name: 'asc' },
  });
  return ok({ items });
});

// POST /api/customers — ADMIN only via customer:manage.
export const POST = handle(async (req: Request) => {
  const { user } = await requireApiPermission('customer:manage', req);
  const body = createCustomerSchema.parse(await req.json());
  const customer = await db.customer.create({ data: body });

  await writeAudit({
    userId: Number(user.id),
    action: 'customer.create',
    targetType: 'Customer',
    targetId: customer.id,
    after: customer,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(customer, 201);
});
