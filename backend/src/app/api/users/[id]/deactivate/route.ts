import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiAdmin } from '@/lib/apiAuth';

type Ctx = { params?: Promise<Record<string, string>> };

// POST /api/users/[id]/deactivate
export const POST = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user: admin } = await requireApiAdmin(req);
  const id = await requireIntParam(ctx);

  if (id === Number(admin.id)) {
    return err('Cannot deactivate yourself', 400);
  }

  // Deactivate user and revoke all their active API tokens in one transaction.
  // This prevents an already-issued Bearer token from working after deactivation.
  // (NextAuth JWT sessions expire naturally within maxAge; we cannot invalidate
  //  stateless JWTs, but revoking API tokens closes the machine-to-machine path.)
  await db.$transaction([
    db.user.update({ where: { id: id }, data: { isActive: false } }),
    db.apiToken.updateMany({ where: { userId: id, isActive: true }, data: { isActive: false } }),
  ]);

  await writeAudit({
    userId: Number(admin.id), action: 'user.deactivate',
    targetType: 'User', targetId: id,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok({ ok: true });
});
