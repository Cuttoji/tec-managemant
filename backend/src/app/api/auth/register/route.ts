import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { handle, ok } from '@/lib/apiResponse';
import { ApiError } from '@/lib/apiAuth';
import { writeAudit } from '@/lib/apiResponse';
import { registerSchema } from '@/lib/schemas';

const DEFAULT_PERMISSIONS = ['maintenance:claim', 'maintenance:complete', 'maintenance:edit'];

// Public self-registration: always TECHNICIAN.
// Creating ADMIN (or granting elevated permissions) is admin-only via /api/users.
export const POST = handle(async (req: Request) => {
  if (process.env.ALLOW_SELF_REGISTER !== 'true') {
    throw new ApiError(403, 'Self-registration is disabled');
  }

  const body = registerSchema.parse(await req.json());
  const { email, password, name } = body;

  const hash = await bcrypt.hash(password, 10);
  const user = await db.user.create({
    data: {
      name: name ?? email.split('@')[0],
      email,
      passwordHash: hash,
      role: 'TECHNICIAN',
    },
  });

  await db.userPermission.createMany({
    data: DEFAULT_PERMISSIONS.map((permission) => ({
      userId:    user.id,
      permission,
      grantedBy: user.id,
    })),
    skipDuplicates: true,
  });

  await writeAudit({
    userId: user.id,
    action: 'user.register',
    targetType: 'User',
    targetId: user.id,
    after: { email: user.email, role: user.role },
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok({ id: user.id, email: user.email, role: user.role }, 201);
});
