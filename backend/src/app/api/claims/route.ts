import { db } from '@/lib/db';
import { handle, ok, err, writeAudit } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';
import { createClaimSchema } from '@/lib/schemas';
import { CLAIM_STATUSES } from '@/lib/constants';

const CLAIM_INCLUDE = {
  part:          { select: { id: true, code: true, name: true, kind: true, unit: true } },
  createdByUser: { select: { id: true, name: true, email: true } },
} as const;

// GET /api/claims — list supplier claims. Filters: status, partId.
export const GET = handle(async (req: Request) => {
  await requireApiPermission('stock:view', req);
  const sp = new URL(req.url).searchParams;

  const status = sp.get('status');
  if (status !== null && !(CLAIM_STATUSES as readonly string[]).includes(status)) {
    return err('Invalid status', 400);
  }
  const partId = sp.get('partId');
  const partFilter = partId !== null ? Number(partId) : undefined;
  if (partFilter !== undefined && (!Number.isInteger(partFilter) || partFilter <= 0)) {
    return err('Invalid partId', 400);
  }

  const items = await db.claimRecord.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(partFilter !== undefined ? { partId: partFilter } : {}),
    },
    include: CLAIM_INCLUDE,
    orderBy: { sentAt: 'desc' },
  });
  return ok({ items });
});

// POST /api/claims — record a claim sent to a supplier (PART parts only).
export const POST = handle(async (req: Request) => {
  const { user } = await requireApiPermission('stock:manage', req);
  const body = createClaimSchema.parse(await req.json());

  const part = await db.part.findUnique({ where: { id: body.partId }, select: { id: true, kind: true } });
  if (!part) return err('Part not found', 404);
  if (part.kind !== 'PART') return err('Claims are only allowed for PART parts', 400);

  const claim = await db.claimRecord.create({
    data: {
      claimNo:      body.claimNo,
      supplierName: body.supplierName,
      partId:       body.partId,
      qty:          body.qty,
      sentAt:       new Date(body.sentAt),
      note:         body.note ?? null,
      status:       'PENDING',
      createdBy:    Number(user.id),
    },
    include: CLAIM_INCLUDE,
  });

  await writeAudit({
    userId: Number(user.id),
    action: 'claim.create',
    targetType: 'ClaimRecord',
    targetId: claim.id,
    after: claim,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(claim, 201);
});
