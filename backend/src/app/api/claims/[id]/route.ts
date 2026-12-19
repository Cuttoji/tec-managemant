import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiPermission, ApiError } from '@/lib/apiAuth';
import { updateClaimSchema } from '@/lib/schemas';
import { receiveStock, getCentralLocation } from '@/lib/stock';

type Ctx = { params?: Promise<Record<string, string>> };

const CLAIM_INCLUDE = {
  part:          { select: { id: true, code: true, name: true, kind: true, unit: true } },
  createdByUser: { select: { id: true, name: true, email: true } },
} as const;

// GET /api/claims/[id]
export const GET = handle(async (req: Request, ctx: Ctx | undefined) => {
  await requireApiPermission('stock:view', req);
  const id = await requireIntParam(ctx);
  const claim = await db.claimRecord.findUnique({ where: { id }, include: CLAIM_INCLUDE });
  if (!claim) return err('Claim not found', 404);
  return ok(claim);
});

// PATCH /api/claims/[id] — update status/note. Marking RECEIVED credits central stock.
export const PATCH = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('stock:manage', req);
  const id = await requireIntParam(ctx);
  const body = updateClaimSchema.parse(await req.json());

  const before = await db.claimRecord.findUnique({ where: { id } });
  if (!before) return err('Claim not found', 404);

  // A claim that has already been received/rejected is final.
  if (before.status !== 'PENDING' && body.status !== undefined && body.status !== before.status) {
    return err('Claim has already been processed', 409);
  }

  const receivedAt = body.receivedAt ? new Date(body.receivedAt) : undefined;
  const notePatch = body.note !== undefined ? { note: body.note } : {};

  let claim;
  if (body.status === 'RECEIVED' && before.status !== 'RECEIVED') {
    const userId = Number(user.id);
    claim = await db.$transaction(async (tx) => {
      const central = await getCentralLocation(tx);
      if (!central) throw new ApiError(500, 'Central stock location not found');

      await receiveStock(tx, {
        partId:     before.partId,
        locationId: central.id,
        qty:        before.qty,
        createdBy:  userId,
        type:       'CLAIM_RECEIVE',
        reason:     `claim ${before.claimNo}`,
      });

      return tx.claimRecord.update({
        where: { id },
        data: { status: 'RECEIVED', receivedAt: receivedAt ?? new Date(), ...notePatch },
        include: CLAIM_INCLUDE,
      });
    });
  } else {
    claim = await db.claimRecord.update({
      where: { id },
      data: {
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(receivedAt !== undefined ? { receivedAt } : {}),
        ...notePatch,
      },
      include: CLAIM_INCLUDE,
    });
  }

  await writeAudit({
    userId: Number(user.id), action: 'claim.update', targetType: 'ClaimRecord', targetId: id,
    before, after: claim,
    ip: req.headers.get('x-forwarded-for'), userAgent: req.headers.get('user-agent'),
  });

  return ok(claim);
});
