import { getUser } from '@/lib/auth';
import { readImage } from '@/lib/images';

/** Repair photos can show customer documents, so only signed-in staff can open them. */
export async function GET(_request: Request, { params }: RouteContext<'/files/[name]'>) {
  if (!(await getUser())) return new Response(null, { status: 401 });
  const image = await readImage((await params).name);
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image.bytes), {
    headers: { 'Content-Type': image.type, 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
}
