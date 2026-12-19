import { db } from '@/lib/db';
import { handle, ok, err, parsePagination, writeAudit } from '@/lib/apiResponse';
import { requireApiAuth, requireApiAdmin } from '@/lib/apiAuth';
import { createAssetSchema } from '@/lib/schemas';
import { resolveCustomerContract, assertLocationCustomer } from '@/lib/customerContract';

const ASSET_FIELDS = [
  'type', 'brand', 'model', 'serialNumber', 'assetTag', 'locationId',
  'customerId', 'contractId', 'cpu', 'ramGb', 'storageType', 'storageGb', 'purchaseDate',
] as const;

// GET /api/assets — list with pagination + filters
export const GET = handle(async (req: Request) => {
  await requireApiAuth(req);

  const sp = new URL(req.url).searchParams;
  const { page, limit, skip } = parsePagination(sp);

  const where: any = {};
  const q = sp.get('q');
  if (q) {
    // MySQL: Prisma's `mode: 'insensitive'` is not supported by the MySQL
    // provider; the default collation is case-insensitive already.
    where.OR = [
      { serialNumber: { contains: q } },
      { assetTag:     { contains: q } },
      { model:        { contains: q } },
      { brand:        { contains: q } },
    ];
  }
  if (sp.get('type')) {
    const VALID_TYPES = ['PRINTER', 'COMPUTER', 'SCANNER', 'OTHER'];
    const typeParam = sp.get('type')!;
    if (!VALID_TYPES.includes(typeParam)) {
      return err(`type must be one of: ${VALID_TYPES.join(', ')}`, 400);
    }
    where.type = typeParam;
  }
  if (sp.get('locationId')) {
    const locId = Number(sp.get('locationId'));
    if (!Number.isInteger(locId) || locId <= 0) return err('Invalid locationId', 400);
    where.locationId = locId;
  }
  for (const field of ['customerId', 'contractId'] as const) {
    const rawId = sp.get(field);
    if (rawId !== null) {
      const id = Number(rawId);
      if (!Number.isInteger(id) || id <= 0) return err(`Invalid ${field}`, 400);
      where[field] = id;
    }
  }
  if (sp.get('needsReview') === 'true')  where.needsReview = true;
  if (sp.get('isActive') === 'true')     where.isActive    = true;
  if (sp.get('isActive') === 'false')    where.isActive    = false;

  const [items, total] = await Promise.all([
    db.asset.findMany({
      where, skip, take: limit,
      orderBy: { id: 'desc' },
      include: { location: true, customer: true, contract: true },
    }),
    db.asset.count({ where }),
  ]);

  return ok({ items, total, page, limit });
});

// POST /api/assets — create asset (admin only)
export const POST = handle(async (req: Request) => {
  const { user } = await requireApiAdmin(req);
  const body = createAssetSchema.parse(await req.json());

  const data: any = { type: body.type };
  for (const f of ASSET_FIELDS.filter((f) => f !== 'type')) {
    if ((body as any)[f] !== undefined) data[f] = (body as any)[f];
  }
  if (data.locationId)  data.locationId  = Number(data.locationId);
  if (data.ramGb)       data.ramGb       = Number(data.ramGb);
  if (data.storageGb)   data.storageGb   = Number(data.storageGb);
  if (data.purchaseDate) data.purchaseDate = new Date(data.purchaseDate);

  Object.assign(data, await resolveCustomerContract(body.customerId, body.contractId));
  await assertLocationCustomer(body.locationId, data.customerId ?? null);

  const asset = await db.asset.create({
    data,
    include: { location: true, customer: true, contract: true },
  });

  await writeAudit({
    userId: Number(user.id), action: 'asset.create',
    targetType: 'Asset', targetId: asset.id, after: asset,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(asset, 201);
});
