import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';
import { updateContractRateSchema } from '@/lib/schemas';

type Ctx = { params?: Promise<Record<string, string>> };

/**
 * Inclusive period-overlap check. `null` end = open-ended.
 * Overlap when: (newFrom <= exTo || exTo == null) && (exFrom <= newTo || newTo == null)
 */
function hasOverlap(
  existing: Array<{ id: number; effectiveFrom: Date; effectiveTo: Date | null }>,
  from: Date,
  to: Date | null,
  excludeId: number,
): boolean {
  const fromMs = from.getTime();
  const toMs = to ? to.getTime() : null;
  return existing.some((ex) => {
    if (ex.id === excludeId) return false;
    const exFrom = new Date(ex.effectiveFrom).getTime();
    const exTo = ex.effectiveTo ? new Date(ex.effectiveTo).getTime() : null;
    return (exTo == null || fromMs <= exTo) && (toMs == null || exFrom <= toMs);
  });
}

// PATCH /api/contracts/[id]/rates/[rateId]
export const PATCH = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('customer:manage', req);
  const id = await requireIntParam(ctx);
  const rateId = await requireIntParam(ctx, 'rateId');

  const before = await db.contractRate.findFirst({ where: { id: rateId, contractId: id } });
  if (!before) return err('Rate not found', 404);

  const body = updateContractRateSchema.parse(await req.json());
  if (Object.keys(body).length === 0) return err('At least one field is required', 400);

  const from = body.effectiveFrom !== undefined
    ? new Date(`${body.effectiveFrom}T00:00:00.000Z`)
    : before.effectiveFrom;
  const to = body.effectiveTo === undefined
    ? before.effectiveTo
    : body.effectiveTo ? new Date(`${body.effectiveTo}T00:00:00.000Z`) : null;

  if (to != null && to.getTime() < from.getTime()) {
    return err('effectiveTo must be on or after effectiveFrom', 400);
  }

  const existing = await db.contractRate.findMany({ where: { contractId: id } });
  if (hasOverlap(existing, from, to, rateId)) {
    return err('Rate period overlaps an existing rate', 409);
  }

  const data: Record<string, unknown> = {};
  if (body.pricePerPageBw    !== undefined) data.pricePerPageBw    = body.pricePerPageBw;
  if (body.pricePerPageColor !== undefined) data.pricePerPageColor = body.pricePerPageColor;
  if (body.effectiveFrom     !== undefined) data.effectiveFrom     = from;
  if (body.effectiveTo       !== undefined) data.effectiveTo       = to;

  const rate = await db.contractRate.update({ where: { id: rateId }, data });

  await writeAudit({
    userId: Number(user.id), action: 'contract.rate.update', targetType: 'Contract', targetId: id,
    before, after: rate,
    ip: req.headers.get('x-forwarded-for'), userAgent: req.headers.get('user-agent'),
  });
  return ok(rate);
});

// DELETE /api/contracts/[id]/rates/[rateId]
export const DELETE = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('customer:manage', req);
  const id = await requireIntParam(ctx);
  const rateId = await requireIntParam(ctx, 'rateId');

  const rate = await db.contractRate.findFirst({ where: { id: rateId, contractId: id } });
  if (!rate) return err('Rate not found', 404);

  await db.contractRate.delete({ where: { id: rateId } });

  await writeAudit({
    userId: Number(user.id), action: 'contract.rate.delete', targetType: 'Contract', targetId: id,
    before: rate,
    ip: req.headers.get('x-forwarded-for'), userAgent: req.headers.get('user-agent'),
  });
  return ok({ deleted: true });
});
