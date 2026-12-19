'use client';

import useSWR from 'swr';
import { api } from '@/lib/api';
import type { PageCounter } from '@/lib/types';
import type { PageCounterInput } from '@/lib/validators';

// ─── Page Counters — เลขหน้าของเครื่องพิมพ์ (Phase 2.4 / 2.5) ──────────────────

/** GET /api/assets/[id]/page-history → ประวัติทั้งหมด (เก่า → ใหม่) */
export function usePageHistory(assetId: number | string | undefined) {
  const key = assetId != null ? `/api/assets/${assetId}/page-history` : null;
  return useSWR<PageCounter[]>(key, (url: string) =>
    api.get<{ items: PageCounter[] }>(url).then((response) => response.items),
  );
}

/** POST /api/assets/[id]/page-counters (permission: maintenance:complete) */
export function createPageCounter(
  assetId: number | string,
  input: PageCounterInput,
): Promise<PageCounter> {
  return api.post<PageCounter>(`/api/assets/${assetId}/page-counters`, input);
}

/** PATCH /api/assets/[id]/page-counters/[counterId] (ADMIN เท่านั้น) */
export function updatePageCounter(
  assetId: number | string,
  counterId: number,
  input: Partial<PageCounterInput>,
): Promise<PageCounter> {
  return api.patch<PageCounter>(`/api/assets/${assetId}/page-counters/${counterId}`, input);
}

/** DELETE /api/assets/[id]/page-counters/[counterId] (ADMIN เท่านั้น) */
export function deletePageCounter(
  assetId: number | string,
  counterId: number,
): Promise<{ deleted: boolean }> {
  return api.delete<{ deleted: boolean }>(
    `/api/assets/${assetId}/page-counters/${counterId}`,
  );
}
