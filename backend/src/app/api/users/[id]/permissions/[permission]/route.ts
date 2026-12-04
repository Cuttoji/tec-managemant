import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiAdmin } from '@/lib/apiAuth';
import { GRANTABLE_PERMISSIONS } from '@/lib/rbac';

type Ctx = { params?: Promise<Record<string, string>> };

const DEFAULT_PERMISSIONS = ['maintenance:claim', 'maintenance:complete', 'maintenance:edit'];

// DELETE /api/users/[id]/permissions/[permission]
export const DELETE = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user: admin } = await requireApiAdmin(req);
  const { permission } = await (ctx?.params ?? Promise.resolve({ permission: '' }));
  const id = await requireIntParam(ctx);

  if (DEFAULT_PERMISSIONS.includes(permission)) {
    return err('Default permissions cannot be revoked', 400);
  }
  if (!(GRANTABLE_PERMISSIONS as readonly string[]).includes(permission)) {
    return err(`Unknown permission: ${permission}`, 400);
  }

  await db.userPermission.delete({
    where: { userId_permission: { userId: id, permission } },
  });

  await writeAudit({
    userId: Number(admin.id), action: 'user.permission_revoke',
    targetType: 'User', targetId: id,
    before: { permission },
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok({ ok: true });
});
