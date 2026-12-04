import { describe, it, expect, vi } from 'vitest';

// Break the apiAuth → auth → db import chain (no DB needed for these units)
vi.mock('@/lib/auth', () => ({ auth: vi.fn() }));

import { handle, ok, parsePagination, requireIntParam } from '@/lib/apiResponse';
import { ApiError } from '@/lib/apiAuth';
import { z } from 'zod';

describe('handle() error mapping', () => {
  it('maps ApiError to its status and message', async () => {
    const h = handle(async () => {
      throw new ApiError(403, 'Forbidden');
    });
    const res = await h(new Request('http://x/api'));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe('Forbidden');
  });

  it('maps ZodError to 400 with issues[]', async () => {
    const schema = z.object({ name: z.string() });
    const h = handle(async (req) => {
      schema.parse(await req.json());
      return ok({});
    });
    const res = await h(
      new Request('http://x/api', { method: 'POST', body: JSON.stringify({}) }),
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('Validation failed');
    expect(body.issues).toEqual([{ field: 'name', message: expect.any(String) }]);
  });

  it('maps a malformed JSON body to 400 (not 500)', async () => {
    const h = handle(async (req) => {
      await req.json();
      return ok({});
    });
    const res = await h(new Request('http://x/api', { method: 'POST', body: '{not json' }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('Invalid JSON body');
  });

  it('maps a Prisma FK violation (P2003) to 400', async () => {
    const h = handle(async () => {
      throw Object.assign(new Error('fk'), { code: 'P2003' });
    });
    const res = await h(new Request('http://x/api'));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('Related record not found');
  });
});

describe('parsePagination', () => {
  const sp = (qs: string) => new URLSearchParams(qs);

  it('defaults to page 1 / limit 25', () => {
    expect(parsePagination(sp(''))).toEqual({ page: 1, limit: 25, skip: 0 });
  });

  it('computes skip from page and limit', () => {
    expect(parsePagination(sp('page=3&limit=10'))).toEqual({ page: 3, limit: 10, skip: 20 });
  });

  it('falls back to defaults for non-numeric or out-of-range input', () => {
    expect(parsePagination(sp('page=abc&limit=-5'))).toEqual({ page: 1, limit: 25, skip: 0 });
    expect(parsePagination(sp('page=0&limit=0'))).toEqual({ page: 1, limit: 25, skip: 0 });
  });

  it('caps limit at 100', () => {
    expect(parsePagination(sp('limit=9999')).limit).toBe(100);
  });
});

describe('requireIntParam', () => {
  it('returns the parsed id for a positive integer', async () => {
    await expect(
      requireIntParam({ params: Promise.resolve({ id: '42' }) }),
    ).resolves.toBe(42);
  });

  it('throws a 404 ApiError for a non-numeric id', async () => {
    await expect(
      requireIntParam({ params: Promise.resolve({ id: 'abc' }) }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('throws a 404 ApiError for a missing id', async () => {
    await expect(requireIntParam(undefined)).rejects.toMatchObject({ status: 404 });
  });
});
