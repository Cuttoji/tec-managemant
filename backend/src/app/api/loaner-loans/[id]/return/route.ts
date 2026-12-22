import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';
import { returnLoanerLoanSchema } from '@/lib/schemas';
import { returnLoanerLoan } from '@/lib/loaner';

// POST /api/loaner-loans/[id]/return — mark a loaner loan as returned (loaner:manage).
export const POST = handle(async (req: Request, ctx: any) => {
  const { user } = await requireApiPermission('loaner:manage', req);
  const id = await requireIntParam(ctx);
  const body = returnLoanerLoanSchema.parse(await req.json());

  const result = await db.$transaction((tx) =>
    returnLoanerLoan(tx, id, body),
  );

  await writeAudit({
    userId: Number(user.id),
    action: 'loaner.return',
    targetType: 'LoanerLoan',
    targetId: id,
    after: { status: 'RETURNED', returnedAt: new Date(), notes: body.notes ?? null },
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(result, 200);
});
