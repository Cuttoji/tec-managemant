import { describe, it, expect, vi } from 'vitest';

// Break the apiAuth → auth → db import chain (no DB needed for these units)
vi.mock('@/lib/auth', () => ({ auth: vi.fn() }));

import { handle, ok } from '@/lib/apiResponse';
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
});
