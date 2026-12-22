import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiAuth, requireApiPermission } from '@/lib/apiAuth';
import { updateLoanerLoanSchema } from '@/lib/schemas';

// GET /api/loaner-loans/[id] — get one loaner loan (auth).
export const GET = handle(async (req: Request, ctx: any) => {
  await requireApiAuth(req);
  const id = await requireIntParam(ctx);

  const loan = await db.loanerLoan.findUnique({
    where: { id },
    include: {
      asset: { select: { id: true, assetTag: true, serialNumber: true, model: true, type: true } },
      technician: { select: { id: true, name: true, email: true } },
      createdByUser: { select: { id: true, name: true, email: true } },
    },
  });
  if (!loan) return err('Loaner loan not found', 404);

  return ok(loan);
});

// PATCH /api/loaner-loans/[id] — update dueDate/notes/status (loaner:manage).
export const PATCH = handle(async (req: Request, ctx: any) => {
  const { user } = await requireApiPermission('loaner:manage', req);
  const id = await requireIntParam(ctx);
  const body = updateLoanerLoanSchema.parse(await req.json());

  const exists = await db.loanerLoan.findUnique({ where: { id }, select: { id: true } });
  if (!exists) return err('Loaner loan not found', 404);

  const loan = await db.loanerLoan.update({
    where: { id },
    data: {
      ...(body.dueDate !== undefined ? { dueDate: body.dueDate ? new Date(body.dueDate) : null } : {}),
      ...(body.notes !== undefined ? { notes: body.notes } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
    },
    include: {
      asset: { select: { id: true, assetTag: true, serialNumber: true, model: true, type: true } },
      technician: { select: { id: true, name: true, email: true } },
    },
  });

  await writeAudit({
    userId: Number(user.id),
    action: 'loaner.update',
    targetType: 'LoanerLoan',
    targetId: id,
    after: body,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(loan);
});

// DELETE /api/loaner-loans/[id] — delete a loaner loan (loaner:manage).
export const DELETE = handle(async (req: Request, ctx: any) => {
  const { user } = await requireApiPermission('loaner:manage', req);
  const id = await requireIntParam(ctx);

  const exists = await db.loanerLoan.findUnique({ where: { id }, select: { id: true, status: true } });
  if (!exists) return err('Loaner loan not found', 404);

  await db.loanerLoan.delete({ where: { id } });

  await writeAudit({
    userId: Number(user.id),
    action: 'loaner.delete',
    targetType: 'LoanerLoan',
    targetId: id,
    after: { status: exists.status },
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok({ deleted: true });
});
