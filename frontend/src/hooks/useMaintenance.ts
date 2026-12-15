'use client';

import useSWR from 'swr';
import { api } from '@/lib/api';
import type {
  ComponentLog,
  ListParams,
  MaintenanceFull,
  MaintenanceLog,
  Paginated,
} from '@/lib/types';
import type {
  ComponentInput,
  MaintenanceCompleteInput,
  MaintenanceCreateInput,
  MaintenanceEditInput,
  MaintenanceReviewInput,
} from '@/lib/validators';
import { buildQuery } from '@/lib/utils';

export function useMaintenance(params: ListParams = {}) {
  const key = `/api/maintenance${buildQuery(params)}`;
  return useSWR<Paginated<MaintenanceFull>>(key, (url: string) =>
    api.get<Paginated<MaintenanceFull>>(url),
  );
}

export function useMaintenanceDetail(id: number | string | undefined) {
  const key = id != null ? `/api/maintenance/${id}` : null;
  return useSWR<MaintenanceFull>(key, (url: string) => api.get<MaintenanceFull>(url));
}

/** GET /api/maintenance/[id]/components */
export function useMaintenanceComponents(id: number | string | undefined) {
  const key = id != null ? `/api/maintenance/${id}/components` : null;
  return useSWR<{ items: ComponentLog[] }>(key, (url: string) =>
    api.get<{ items: ComponentLog[] }>(url),
  );
}

// ─── Mutations — เรียก api แล้วคืนผลลัพธ์ (หน้าเว็บเรียก SWR mutate เอง) ─────────

/** POST /api/maintenance (ADMIN) */
export function createMaintenance(input: MaintenanceCreateInput): Promise<MaintenanceLog> {
  return api.post<MaintenanceLog>('/api/maintenance', input);
}

/** POST /api/maintenance/[id]/claim (permission: maintenance:claim) */
export function claimMaintenance(id: number | string): Promise<MaintenanceFull> {
  return api.post<MaintenanceFull>(`/api/maintenance/${id}/claim`);
}

/** POST /api/maintenance/[id]/complete (permission: maintenance:complete) */
export function completeMaintenance(
  id: number | string,
  input: MaintenanceCompleteInput,
): Promise<MaintenanceFull> {
  return api.post<MaintenanceFull>(`/api/maintenance/${id}/complete`, input);
}

/** POST /api/maintenance/[id]/review (ADMIN) */
export function reviewMaintenance(
  id: number | string,
  input: MaintenanceReviewInput,
): Promise<MaintenanceFull> {
  return api.post<MaintenanceFull>(`/api/maintenance/${id}/review`, input);
}

/** PUT /api/maintenance/[id] (permission: maintenance:edit) */
export function updateMaintenanceDetails(
  id: number | string,
  input: Partial<MaintenanceEditInput>,
): Promise<MaintenanceFull> {
  return api.put<MaintenanceFull>(`/api/maintenance/${id}`, input);
}

/** POST /api/maintenance/[id]/components (permission: maintenance:edit) */
export function addComponent(
  id: number | string,
  input: ComponentInput,
): Promise<ComponentLog> {
  return api.post<ComponentLog>(`/api/maintenance/${id}/components`, input);
}
