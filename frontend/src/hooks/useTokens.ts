'use client';

import useSWR from 'swr';
import { api } from '@/lib/api';
import type { ApiToken } from '@/lib/types';
import type { ApiTokenInput } from '@/lib/validators';

/** POST /api/tokens ตอบ plaintext `token` เพิ่มมา — แสดงได้ครั้งเดียว */
export interface CreatedApiToken extends ApiToken {
  token: string;
}

/**
 * GET /api/tokens (ADMIN)
 * backend ตอบเป็น `{ items }` — hook แปลงให้ผู้เรียกได้ array
 */
export function useTokens(enabled = true) {
  return useSWR<ApiToken[]>(enabled ? '/api/tokens' : null, (url: string) =>
    api.get<{ items: ApiToken[] }>(url).then((r) => r.items),
  );
}

// ─── Mutations — เรียก api แล้วคืนผล (ADMIN) ──────────────────────────────────

/** POST /api/tokens — คืน plaintext `token` ครั้งเดียว */
export function createToken(input: ApiTokenInput): Promise<CreatedApiToken> {
  return api.post<CreatedApiToken>('/api/tokens', input);
}

/** DELETE /api/tokens/[id] — เพิกถอน token (isActive=false) */
export function revokeToken(id: number | string): Promise<ApiToken> {
  return api.delete<ApiToken>(`/api/tokens/${id}`);
}
