'use client';

import useSWR from 'swr';
import { api } from '@/lib/api';
import type { Asset, AssetDetail, ListParams, Paginated } from '@/lib/types';
import type { AssetInput } from '@/lib/validators';
import { buildQuery } from '@/lib/utils';

export function useAssets(params: ListParams = {}) {
  const key = `/api/assets${buildQuery(params)}`;
  return useSWR<Paginated<Asset>>(key, (url: string) => api.get<Paginated<Asset>>(url));
}

export function useAsset(id: number | string | undefined) {
  const key = id != null ? `/api/assets/${id}` : null;
  return useSWR<AssetDetail>(key, (url: string) => api.get<AssetDetail>(url));
}

// ─── Mutations — เรียก api แล้วคืนผลลัพธ์ (หน้าเว็บเรียก SWR mutate เอง) ─────────

/** POST /api/assets (ADMIN) */
export function createAsset(input: AssetInput): Promise<Asset> {
  return api.post<Asset>('/api/assets', input);
}

/** PUT /api/assets/[id] (permission: asset:edit) */
export function updateAsset(
  id: number | string,
  input: Partial<AssetInput>,
): Promise<Asset> {
  return api.put<Asset>(`/api/assets/${id}`, input);
}

/** POST /api/assets/[id]/approve (permission: asset:approve) */
export function approveAsset(id: number | string): Promise<Asset> {
  return api.post<Asset>(`/api/assets/${id}/approve`);
}

/** POST /api/assets/[id]/reject (permission: asset:approve) */
export function rejectAsset(id: number | string): Promise<Asset> {
  return api.post<Asset>(`/api/assets/${id}/reject`);
}

/** POST /api/assets/[id]/retire (permission: asset:retire) */
export function retireAsset(id: number | string): Promise<Asset> {
  return api.post<Asset>(`/api/assets/${id}/retire`);
}
