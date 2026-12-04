import { db } from '@/lib/db';
import { handle, ok, err, writeAudit } from '@/lib/apiResponse';
import { requireApiAdmin } from '@/lib/apiAuth';
import { createApiTokenSchema } from '@/lib/schemas';
import { generateApiToken, hashApiToken, apiTokenPrefix } from '@/lib/apiToken';

const TOKEN_FIELDS = {
  id: true, name: true, prefix: true, userId: true,
  isActive: true, lastUsedAt: true, expiresAt: true, createdAt: true,
} as const;

// GET /api/tokens — list tokens (admin). Never returns the hash/plaintext.
export const GET = handle(async (req: Request) => {
  await requireApiAdmin(req);

  const items = await db.apiToken.findMany({
    orderBy: { id: 'desc' },
    select: TOKEN_FIELDS,
  });

  return ok({ items });
});

// POST /api/tokens — issue a new token (admin). Plaintext is returned ONCE.
export const POST = handle(async (req: Request) => {
  const { user } = await requireApiAdmin(req);
  const body = createApiTokenSchema.parse(await req.json());

  const ownerId = body.userId ?? Number(user.id);
  const owner = await db.user.findUnique({
    where: { id: ownerId },
    select: { id: true, isActive: true },
  });
  if (!owner || !owner.isActive) return err('Owner user not found or inactive', 404);

  const token = generateApiToken();
  const expiresAt = body.expiresInDays
    ? new Date(Date.now() + body.expiresInDays * 86_400_000)
    : null;

  const created = await db.apiToken.create({
    data: {
      name:      body.name,
      tokenHash: hashApiToken(token),
      prefix:    apiTokenPrefix(token),
      userId:    ownerId,
      expiresAt,
    },
    select: TOKEN_FIELDS,
  });

  await writeAudit({
    userId: Number(user.id), action: 'token.create',
    targetType: 'ApiToken', targetId: created.id,
    after: { id: created.id, name: created.name, userId: created.userId, expiresAt: created.expiresAt },
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  // `token` is the only time the plaintext is ever returned.
  return ok({ ...created, token }, 201);
});
