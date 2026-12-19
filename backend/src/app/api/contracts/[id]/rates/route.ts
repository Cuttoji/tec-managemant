import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiAuth, requireApiPermission } from '@/lib/apiAuth';
import { createContractRateSchema } from '@/lib/schemas';

type Ctx = { params?: Promise<Record<string, string>> };

/**
 * Inclusive period-overlap check. `null` end = open-ended.
 * Overlap when: (newFrom <= exTo || exTo == null) && (exFrom <= newTo || newTo == null)
 */
function hasOverlap(
  existing: Array<{ effectiveFrom: Date; effectiveTo: Date | null }>,
  from: Date,
  to: Date | null,
): boolean {
  const fromMs = from.getTime();
  const toMs = to ? to.getTime() : null;
  return existing.some((ex) => {
    const exFrom = new Date(ex.effectiveFrom).getTime();
    const exTo = ex.effectiveTo ? new Date(ex.effectiveTo).getTime() : null;
    return (exTo == null || fromMs <= exTo) && (toMs == null || exFrom <= toMs);
  });
}

// GET /api/contracts/[id]/rates
export const GET = handle(async (req: Request, ctx: Ctx | undefined) => {
  await requireApiAuth(req);
  const id = await requireIntParam(ctx);

  const contract = await db.contract.findUnique({ where: { id }, select: { id: true } });
  if (!contract) return err('Contract not found', 404);

  const items = await db.contractRate.findMany({
    where: { contractId: id },
    orderBy: { effectiveFrom: 'asc' },
  });
  return ok({ items });
});

// POST /api/contracts/[id]/rates
export const POST = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('customer:manage', req);
  const id = await requireIntParam(ctx);

  const contract = await db.contract.findUnique({ where: { id }, select: { id: true } });
  if (!contract) return err('Contract not found', 404);

  const body = createContractRateSchema.parse(await req.json());
  const effectiveFrom = new Date(`${body.effectiveFrom}T00:00:00.000Z`);
  const effectiveTo = body.effectiveTo ? new Date(`${body.effectiveTo}T00:00:00.000Z`) : null;

  const existing = await db.contractRate.findMany({ where: { contractId: id } });
  if (hasOverlap(existing, effectiveFrom, effectiveTo)) {
    return err('Rate period overlaps an existing rate', 409);
  }

  const created = await db.contractRate.create({
    data: {
      contractId:        id,
      pricePerPageBw:    body.pricePerPageBw,
      pricePerPageColor: body.pricePerPageColor,
      effectiveFrom,
      effectiveTo,
    },
  });

  await writeAudit({
    userId: Number(user.id), action: 'contract.rate.create', targetType: 'Contract', targetId: id,
    after: created,
    ip: req.headers.get('x-forwarded-for'), userAgent: req.headers.get('user-agent'),
  });
  return ok(created, 201);
});
