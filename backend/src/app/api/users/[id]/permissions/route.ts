import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiAdmin } from '@/lib/apiAuth';
import { grantPermissionSchema } from '@/lib/schemas';

type Ctx = { params?: Promise<Record<string, string>> };

// GET /api/users/[id]/permissions
export const GET = handle(async (req: Request, ctx: Ctx | undefined) => {
  await requireApiAdmin(req);
  const id = await requireIntParam(ctx);

  const perms = await db.userPermission.findMany({
    where:   { userId: id },
    select:  { permission: true, grantedAt: true },
    orderBy: { grantedAt: 'asc' },
  });

  return ok({ permissions: perms.map((p) => p.permission) });
});

// POST /api/users/[id]/permissions — grant
export const POST = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user: admin } = await requireApiAdmin(req);
  const id = await requireIntParam(ctx);

  const body = grantPermissionSchema.parse(await req.json());

  const target = await db.user.findUnique({ where: { id } });
  if (!target) return err('User not found', 404);
  if (target.role !== 'TECHNICIAN') {
    return err('Permissions can only be granted to TECHNICIAN users', 400);
  }

  // upsert: idempotent — re-granting an existing permission returns 200, not 409.
  const perm = await db.userPermission.upsert({
    where:  { userId_permission: { userId: id, permission: body.permission } },
    create: { userId: id, permission: body.permission, grantedBy: Number(admin.id) },
    update: { grantedBy: Number(admin.id), grantedAt: new Date() },
  });

  await writeAudit({
    userId: Number(admin.id), action: 'user.permission_grant',
    targetType: 'User', targetId: id,
    after: { permission: perm.permission },
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok({ permission: perm.permission }, 201);
});
