'use client';

import useSWR from 'swr';
import { api } from '@/lib/api';
import type { Location, LocationWithCount } from '@/lib/types';
import type { LocationInput } from '@/lib/validators';

/**
 * GET /api/locations
 * backend ตอบเป็น `{ items }` — hook แปลงให้ผู้เรียกได้ array (คงรูปเดิมที่ Assets ใช้)
 */
export function useLocations() {
  return useSWR<LocationWithCount[]>('/api/locations', (url: string) =>
    api.get<{ items: LocationWithCount[] }>(url).then((r) => r.items),
  );
}

export function useLocation(id: number | string | undefined) {
  const key = id != null ? `/api/locations/${id}` : null;
  return useSWR<Location>(key, (url: string) => api.get<Location>(url));
}

// ─── Mutations — เรียก api แล้วคืนผลลัพธ์ (หน้าเว็บเรียก SWR mutate เอง) ─────────

/** POST /api/locations (permission: location:manage) */
export function createLocation(input: LocationInput): Promise<Location> {
  return api.post<Location>('/api/locations', input);
}

/** PUT /api/locations/[id] (permission: location:manage) */
export function updateLocation(
  id: number | string,
  input: LocationInput,
): Promise<Location> {
  return api.put<Location>(`/api/locations/${id}`, input);
}

/** DELETE /api/locations/[id] (ADMIN เท่านั้น) */
export function deleteLocation(id: number | string): Promise<{ ok: boolean }> {
  return api.delete<{ ok: boolean }>(`/api/locations/${id}`);
}

/** POST /api/locations/[id]/map-image (permission: location:manage) */
export function uploadLocationMap(
  id: number | string,
  imageData: string,
): Promise<{ ok: boolean; mapImageUrl: string; location: Location }> {
  return api.post<{ ok: boolean; mapImageUrl: string; location: Location }>(
    `/api/locations/${id}/map-image`,
    { imageData },
  );
}

/** DELETE /api/locations/[id]/map-image (permission: location:manage) */
export function deleteLocationMap(
  id: number | string,
): Promise<{ ok: boolean; location: Location }> {
  return api.delete<{ ok: boolean; location: Location }>(
    `/api/locations/${id}/map-image`,
  );
}
