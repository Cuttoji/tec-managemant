import { db } from '@/lib/db';
import { validSignature } from '@/lib/line';

interface LineEvent { type: string; source?: { type: string; groupId?: string } }

/** LINE calls this when the bot joins or leaves a group. An admin then turns the group on in settings. */
export async function POST(request: Request) {
  const body = await request.text();
  if (!validSignature(body, request.headers.get('x-line-signature'))) return new Response(null, { status: 401 });
  const { events = [] } = JSON.parse(body) as { events?: LineEvent[] };
  for (const { type, source } of events) {
    const id = source?.type === 'group' ? source.groupId : undefined;
    if (!id) continue;
    if (type === 'leave') await db.lineGroup.deleteMany({ where: { id } });
    // Any message also counts, in case the bot joined before the webhook was set up.
    else await db.lineGroup.upsert({ where: { id }, update: {}, create: { id } });
  }
  return new Response(null, { status: 200 });
}
