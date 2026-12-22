import { db } from '@/lib/db';
import { handle, ok, err, parsePagination, writeAudit } from '@/lib/apiResponse';
import { requireApiAuth, requireApiPermission } from '@/lib/apiAuth';
import { createLoanerLoanSchema } from '@/lib/schemas';
import { createLoanerLoan } from '@/lib/loaner';
import { LOANER_STATUSES } from '@/lib/constants';

// GET /api/loaner-loans — list loaner loans (auth). Query: status, page, limit.
// POST /api/loaner-loans — create a loaner loan (loaner:manage).
export const GET = handle(async (req: Request) => {
  await requireApiAuth(req);
  const sp = new URL(req.url).searchParams;
  const status = sp.get('status');
  if (status !== null && !LOANER_STATUSES.includes(status as any)) {
    return err('Invalid status', 400);
  }

  const { page, limit, skip } = parsePagination(sp);
  const [items, total] = await Promise.all([
    db.loanerLoan.findMany({
      where: status ? { status } : {},
      include: {
        asset: { select: { id: true, assetTag: true, serialNumber: true, model: true, type: true } },
        technician: { select: { id: true, name: true, email: true } },
        createdByUser: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    db.loanerLoan.count({ where: status ? { status } : {} }),
  ]);

  return ok({ items, total, page, limit });
});

export const POST = handle(async (req: Request) => {
  const { user } = await requireApiPermission('loaner:manage', req);
  const body = createLoanerLoanSchema.parse(await req.json());

  const result = await db.$transaction((tx) =>
    createLoanerLoan(tx, { ...body, createdBy: Number(user.id) }),
  );

  await writeAudit({
    userId: Number(user.id),
    action: 'loaner.create',
    targetType: 'LoanerLoan',
    targetId: result.loan.id,
    after: {
      assetId: body.assetId,
      technicianId: body.technicianId,
      dueDate: body.dueDate ?? null,
      status: 'LOANED',
    },
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(result, 201);
});
