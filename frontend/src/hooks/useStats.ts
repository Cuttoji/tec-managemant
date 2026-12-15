'use client';

import useSWR from 'swr';
import { api } from '@/lib/api';
import type { AssetStats, MaintenanceStats } from '@/lib/types';

export function useAssetStats() {
  return useSWR<AssetStats>('/api/assets/stats', (url: string) =>
    api.get<AssetStats>(url),
  );
}

export function useMaintenanceStats() {
  return useSWR<MaintenanceStats>('/api/maintenance/stats', (url: string) =>
    api.get<MaintenanceStats>(url),
  );
}
