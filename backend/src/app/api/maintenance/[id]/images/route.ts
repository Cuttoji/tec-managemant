import { db } from '@/lib/db';
import { handle, ok, err, requireIntParam, writeAudit } from '@/lib/apiResponse';
import { requireApiPermission } from '@/lib/apiAuth';
import {
  addMaintenanceImageSchema,
  deleteMaintenanceImageSchema,
} from '@/lib/schemas';

type Ctx = { params?: Promise<Record<string, string>> };
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_DATA_URL_PATTERN = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

function isAllowedImageDataUrl(value: string): boolean {
  const match = IMAGE_DATA_URL_PATTERN.exec(value);
  if (!match) return false;

  const [, format, encoded] = match;
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES || bytes.toString('base64') !== encoded) {
    return false;
  }

  if (format === 'jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (format === 'png') {
    return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
}

// POST /api/maintenance/[id]/images
export const POST = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('maintenance:edit', req);
  const id = await requireIntParam(ctx);
  const body = addMaintenanceImageSchema.parse(await req.json());

  if (!isAllowedImageDataUrl(body.imageData)) {
    return err('Image must be a valid JPG, PNG, or WebP file no larger than 5 MB', 400);
  }

  const maintenance = await db.maintenanceLog.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!maintenance) return err('Maintenance log not found', 404);

  const image = await db.maintenanceImage.create({
    data: {
      maintenanceId: id,
      url: body.imageData,
      caption: body.caption?.trim() || null,
    },
  });

  await writeAudit({
    userId: Number(user.id),
    action: 'maintenance.image.add',
    targetType: 'MaintenanceLog',
    targetId: id,
    after: { imageId: image.id, caption: image.caption },
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok(image, 201);
});

// DELETE /api/maintenance/[id]/images?imageId=123
export const DELETE = handle(async (req: Request, ctx: Ctx | undefined) => {
  const { user } = await requireApiPermission('maintenance:edit', req);
  const id = await requireIntParam(ctx);
  const { imageId } = deleteMaintenanceImageSchema.parse({
    imageId: new URL(req.url).searchParams.get('imageId'),
  });

  const deleted = await db.maintenanceImage.deleteMany({
    where: { id: imageId, maintenanceId: id },
  });
  if (deleted.count === 0) return err('Maintenance image not found', 404);

  await writeAudit({
    userId: Number(user.id),
    action: 'maintenance.image.delete',
    targetType: 'MaintenanceLog',
    targetId: id,
    before: { imageId },
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  });

  return ok({ deleted: true });
});
