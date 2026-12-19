import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiAuth, requireApiPermission } from '@/lib/apiAuth';
import { updateCustomerSchema } from '@/lib/schemas';

type Ctx = { params?: Promise<Record<string, string>> };

// GET /api/customers/[id]
export const GET = handle(async (req: Request, ctx: Ctx | undefined) => {
  await requireApiAuth(req);
  const id = await requireIntParam(ctx);
  const customer = await db.customer.findUnique({
    where: { id },
    include: { _count: { select: { assets: true, contracts: true, locations: true } } },
  });
  if (!customer) return err('Customer not found', 404);
  return ok(customer);
});

// PATCH /api/customers/[id]
export const PATCH = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('customer:manage', req);
  const id = await requireIntParam(ctx);
  const body = updateCustomerSchema.parse(await req.json());
  if (Object.keys(body).length === 0) return err('At least one field is required', 400);

  const before = await db.customer.findUnique({ where: { id } });
  if (!before) return err('Customer not found', 404);
  const customer = await db.customer.update({ where: { id }, data: body });

  await writeAudit({
    userId: Number(user.id), action: 'customer.update', targetType: 'Customer', targetId: id,
    before, after: customer,
    ip: req.headers.get('x-forwarded-for'), userAgent: req.headers.get('user-agent'),
  });
  return ok(customer);
});

// DELETE /api/customers/[id]
export const DELETE = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('customer:manage', req);
  const id = await requireIntParam(ctx);
  const customer = await db.customer.findUnique({
    where: { id },
    include: { _count: { select: { assets: true, contracts: true, locations: true } } },
  });
  if (!customer) return err('Customer not found', 404);

  const { assets, contracts, locations } = customer._count;
  if (assets + contracts + locations > 0) {
    return err('Cannot delete a customer that has linked assets, contracts, or locations', 409);
  }

  await db.customer.delete({ where: { id } });
  await writeAudit({
    userId: Number(user.id), action: 'customer.delete', targetType: 'Customer', targetId: id,
    before: customer,
    ip: req.headers.get('x-forwarded-for'), userAgent: req.headers.get('user-agent'),
  });
  return ok({ deleted: true });
});
