import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiAuth, requireApiAdmin, requireApiPermission } from '@/lib/apiAuth';
import { updateAssetSchema } from '@/lib/schemas';
import { resolveCustomerContract, assertLocationCustomer } from '@/lib/customerContract';

type Ctx = { params?: Promise<Record<string, string>> };

const ASSET_FIELDS = [
  'type', 'brand', 'model', 'serialNumber', 'assetTag', 'locationId',
  'customerId', 'contractId', 'cpu', 'ramGb', 'storageType', 'storageGb', 'purchaseDate',
] as const;

// GET /api/assets/[id]
export const GET = handle(async (req: Request, ctx: Ctx | undefined) => {
  await requireApiAuth(req);
  const id = await requireIntParam(ctx);

  const asset = await db.asset.findUnique({
    where: { id: id },
    include: {
      location:    true,
      customer:    true,
      contract:    true,
      pageCounters: { orderBy: { recordedAt: 'desc' }, take: 5 },
    },
  });
  if (!asset) return err('Asset not found', 404);
  return ok(asset);
});

// PUT /api/assets/[id]
export const PUT = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('asset:edit', req);
  const id = await requireIntParam(ctx);

  const body = updateAssetSchema.parse(await req.json());
  const before = await db.asset.findUnique({ where: { id: id } });
  if (!before) return err('Asset not found', 404);

  const data: any = {};
  for (const f of ASSET_FIELDS) {
    if ((body as any)[f] !== undefined) data[f] = (body as any)[f];
  }
  if (data.locationId  !== undefined) data.locationId  = data.locationId  ? Number(data.locationId)  : null;
  if (data.ramGb       !== undefined) data.ramGb       = data.ramGb       ? Number(data.ramGb)       : null;
  if (data.storageGb   !== undefined) data.storageGb   = data.storageGb   ? Number(data.storageGb)   : null;
  if (data.purchaseDate !== undefined) data.purchaseDate = data.purchaseDate ? new Date(data.purchaseDate) : null;

  if (body.customerId !== undefined || body.contractId !== undefined) {
    Object.assign(data, await resolveCustomerContract(
      body.customerId !== undefined ? body.customerId : before.customerId,
      body.contractId !== undefined ? body.contractId : before.contractId,
    ));
  }

  const resolvedLocationId = data.locationId !== undefined ? data.locationId : before.locationId;
  const resolvedCustomerId = data.customerId !== undefined ? data.customerId : before.customerId;
  await assertLocationCustomer(resolvedLocationId, resolvedCustomerId ?? null);

  const asset = await db.asset.update({
    where: { id: id },
    data,
    include: { location: true, customer: true, contract: true },
  });

  await writeAudit({
    userId: Number(user.id), action: 'asset.update',
    targetType: 'Asset', targetId: asset.id,
    before, after: asset,
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(asset);
});
