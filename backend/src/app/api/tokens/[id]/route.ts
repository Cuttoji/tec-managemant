import { db } from '@/lib/db';
import { handle, ok, err, writeAudit } from '@/lib/apiResponse';
import { requireApiAdmin } from '@/lib/apiAuth';

type Ctx = { params?: Promise<Record<string, string>> };

// DELETE /api/tokens/[id] — revoke a token (admin). Sets isActive=false.
export const DELETE = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiAdmin(req);
  const { id } = await (ctx?.params ?? Promise.resolve({ id: '' }));

  const existing = await db.apiToken.findUnique({
    where: { id: Number(id) },
    select: { id: true, isActive: true },
  });
  if (!existing) return err('Not found', 404);

  const revoked = await db.apiToken.update({
    where: { id: Number(id) },
    data:  { isActive: false },
    select: { id: true, name: true, prefix: true, userId: true, isActive: true, lastUsedAt: true, expiresAt: true, createdAt: true },
  });

  await writeAudit({
    userId: Number(user.id), action: 'token.revoke',
    targetType: 'ApiToken', targetId: Number(id), after: revoked,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(revoked);
});
