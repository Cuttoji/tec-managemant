import { db } from '@/lib/db';
import { handle, ok, err, writeAudit } from '@/lib/apiResponse';
import { requireApiAuth, requireApiPermission } from '@/lib/apiAuth';
import { createContractSchema } from '@/lib/schemas';

// GET /api/contracts?customerId=...
export const GET = handle(async (req: Request) => {
  await requireApiAuth(req);
  const rawCustomerId = new URL(req.url).searchParams.get('customerId');
  let customerId: number | undefined;
  if (rawCustomerId !== null) {
    customerId = Number(rawCustomerId);
    if (!Number.isInteger(customerId) || customerId <= 0) return err('Invalid customerId', 400);
  }

  const items = await db.contract.findMany({
    where: customerId === undefined ? undefined : { customerId },
    include: {
      customer: { select: { id: true, name: true, isActive: true } },
      _count: { select: { assets: true } },
    },
    orderBy: [{ customerId: 'asc' }, { name: 'asc' }],
  });
  return ok({ items });
});

// POST /api/contracts — ADMIN only via customer:manage.
export const POST = handle(async (req: Request) => {
  const { user } = await requireApiPermission('customer:manage', req);
  const body = createContractSchema.parse(await req.json());
  const customer = await db.customer.findUnique({
    where: { id: body.customerId },
    select: { id: true },
  });
  if (!customer) return err('Customer not found', 404);

  const contract = await db.contract.create({
    data: {
      ...body,
      startDate: new Date(`${body.startDate}T00:00:00.000Z`),
      endDate: body.endDate ? new Date(`${body.endDate}T00:00:00.000Z`) : null,
    },
    include: { customer: { select: { id: true, name: true } } },
  });
  await writeAudit({
    userId: Number(user.id), action: 'contract.create', targetType: 'Contract', targetId: contract.id,
    after: contract,
    ip: req.headers.get('x-forwarded-for'), userAgent: req.headers.get('user-agent'),
  });
  return ok(contract, 201);
});
