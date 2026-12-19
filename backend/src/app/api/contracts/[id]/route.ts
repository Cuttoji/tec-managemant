import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiAuth, requireApiPermission } from '@/lib/apiAuth';
import { updateContractSchema } from '@/lib/schemas';

type Ctx = { params?: Promise<Record<string, string>> };

// GET /api/contracts/[id]
export const GET = handle(async (req: Request, ctx: Ctx | undefined) => {
  await requireApiAuth(req);
  const id = await requireIntParam(ctx);
  const contract = await db.contract.findUnique({
    where: { id },
    include: {
      customer: { select: { id: true, name: true, isActive: true } },
      _count: { select: { assets: true } },
    },
  });
  if (!contract) return err('Contract not found', 404);
  return ok(contract);
});

// PATCH /api/contracts/[id]
export const PATCH = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('customer:manage', req);
  const id = await requireIntParam(ctx);
  const body = updateContractSchema.parse(await req.json());
  if (Object.keys(body).length === 0) return err('At least one field is required', 400);

  const before = await db.contract.findUnique({ where: { id } });
  if (!before) return err('Contract not found', 404);

  const startDate = body.startDate ?? before.startDate.toISOString().slice(0, 10);
  const endDate = body.endDate === undefined
    ? before.endDate?.toISOString().slice(0, 10) ?? null
    : body.endDate;
  if (endDate && endDate < startDate) return err('endDate must be on or after startDate', 400);

  if (body.customerId !== undefined) {
    const customer = await db.customer.findUnique({ where: { id: body.customerId }, select: { id: true } });
    if (!customer) return err('Customer not found', 404);
  }

  const data = {
    ...body,
    ...(body.startDate !== undefined ? { startDate: new Date(`${body.startDate}T00:00:00.000Z`) } : {}),
    ...(body.endDate !== undefined
      ? { endDate: body.endDate ? new Date(`${body.endDate}T00:00:00.000Z`) : null }
      : {}),
  };
  const contract = await db.contract.update({
    where: { id },
    data,
    include: { customer: { select: { id: true, name: true, isActive: true } } },
  });

  await writeAudit({
    userId: Number(user.id), action: 'contract.update', targetType: 'Contract', targetId: id,
    before, after: contract,
    ip: req.headers.get('x-forwarded-for'), userAgent: req.headers.get('user-agent'),
  });
  return ok(contract);
});

// DELETE /api/contracts/[id]
export const DELETE = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('customer:manage', req);
  const id = await requireIntParam(ctx);
  const contract = await db.contract.findUnique({
    where: { id },
    include: { _count: { select: { assets: true } } },
  });
  if (!contract) return err('Contract not found', 404);
  if (contract._count.assets > 0) {
    return err('Cannot delete a contract that has linked assets', 409);
  }

  await db.contract.delete({ where: { id } });
  await writeAudit({
    userId: Number(user.id), action: 'contract.delete', targetType: 'Contract', targetId: id,
    before: contract,
    ip: req.headers.get('x-forwarded-for'), userAgent: req.headers.get('user-agent'),
  });
  return ok({ deleted: true });
});
