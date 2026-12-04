/**
 * apiResponse.ts — lightweight Next.js API response helpers
 */
import { NextRequest, NextResponse } from 'next/server';
import { ApiError } from './apiAuth';
import { ZodError } from 'zod';

export function ok(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function err(message: string, status = 500) {
  return NextResponse.json({ error: message }, { status });
}

type RouteContext = { params?: Promise<Record<string, string>> };
type RouteHandler = (req: Request, ctx?: RouteContext) => Promise<NextResponse>;

/**
 * Wrap an async handler and translate known error types automatically.
 * Usage:
 *   export const GET = handle(async (req) => { ... return ok(data); });
 */
export function handle(fn: RouteHandler): RouteHandler {
  return async (req: Request, ctx?: RouteContext): Promise<NextResponse> => {
    try {
      return await fn(req, ctx);
    } catch (e: any) {
      if (e instanceof ApiError) return err(e.message, e.status);
      if (e instanceof ZodError) {
        const issues = e.issues.map((i) => ({
          field:   i.path.join('.') || 'root',
          message: i.message,
        }));
        return NextResponse.json({ error: 'Validation failed', issues }, { status: 400 });
      }
      // `await req.json()` on a malformed body throws SyntaxError → treat as bad input.
      if (e instanceof SyntaxError) return err('Invalid JSON body', 400);
      if (e?.code === 'P2002') return err('Already exists', 409);
      if (e?.code === 'P2003') return err('Related record not found', 400);
      if (e?.code === 'P2025') return err('Not found', 404);
      console.error('[API Error]', e);
      return err(e?.message || 'Internal server error', 500);
    }
  };
}

/**
 * Read a positive-integer route param (default `id`).
 * Throws 404 when the value is missing / non-numeric so a bad URL never
 * reaches Prisma as `NaN` (which would surface as a 500).
 */
export async function requireIntParam(
  ctx: RouteContext | undefined,
  name = 'id',
): Promise<number> {
  const params = await (ctx?.params ?? Promise.resolve({} as Record<string, string>));
  const value = Number(params[name]);
  if (!Number.isInteger(value) || value <= 0) throw new ApiError(404, 'Not found');
  return value;
}

/**
 * Parse `page` / `limit` query params safely.
 * Defaults page=1, limit=25; limit is clamped to 1..100.
 */
export function parsePagination(sp: URLSearchParams): { page: number; limit: number; skip: number } {
  const rawPage  = Number(sp.get('page'));
  const rawLimit = Number(sp.get('limit'));
  const page  = Number.isInteger(rawPage)  && rawPage  >= 1 ? rawPage : 1;
  const limit = Number.isInteger(rawLimit) && rawLimit >= 1 ? Math.min(100, rawLimit) : 25;
  return { page, limit, skip: (page - 1) * limit };
}

/** Write an AuditLog row — fire-and-forget, never throws */
export async function writeAudit(opts: {
  userId: number;
  action: string;
  targetType: string;
  targetId: number;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
  userAgent?: string | null;
}) {
  const { db } = await import('@/lib/db');
  db.auditLog
    .create({
      data: {
        userId:     opts.userId,
        action:     opts.action,
        targetType: opts.targetType,
        targetId:   opts.targetId,
        before:     opts.before != null ? JSON.stringify(opts.before) : undefined,
        after:      opts.after  != null ? JSON.stringify(opts.after)  : undefined,
        ip:         opts.ip     ?? null,
        userAgent:  opts.userAgent?.slice(0, 500) ?? null,
      },
    })
    .catch((e: any) => console.error('[audit] write failed:', e.message));
}
