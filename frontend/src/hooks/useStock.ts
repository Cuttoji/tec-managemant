'use client';

import useSWR from 'swr';

import { api } from '@/lib/api';
import type {
  ClaimRecord,
  LowStockItem,
  Part,
  Paginated,
  PartKind,
  StockBalance,
  StockLocation,
  StockLocationType,
  StockMovement,
  StockMovementType,
} from '@/lib/types';
import type {
  ClaimInput,
  PartInput,
  StockAdjustInput,
  StockReceiveInput,
  StockTransferInput,
} from '@/lib/validators';

/** สร้าง querystring จาก object (ข้ามค่า undefined/null/ค่าว่าง) */
export function toQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    sp.set(key, String(value));
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

// ─── Parts — วัสดุ/อะไหล่ ─────────────────────────────────────────────────────

/** GET /api/parts (permission: stock:view) */
export function useParts(options: { kind?: PartKind; activeOnly?: boolean; q?: string } = {}) {
  const query = toQuery({
    kind: options.kind,
    activeOnly: options.activeOnly ? 'true' : undefined,
    q: options.q,
  });
  return useSWR<Part[]>(`/api/parts${query}`, (url: string) =>
    api.get<{ items: Part[] }>(url).then((r) => r.items),
  );
}

/** POST /api/parts (permission: stock:manage) */
export function createPart(input: PartInput): Promise<Part> {
  return api.post<Part>('/api/parts', input);
}

/** PATCH /api/parts/[id] (permission: stock:manage) */
export function updatePart(id: number, input: Partial<PartInput>): Promise<Part> {
  return api.patch<Part>(`/api/parts/${id}`, input);
}

/** DELETE /api/parts/[id] (permission: stock:manage) */
export function deletePart(id: number): Promise<{ deleted: boolean }> {
  return api.delete<{ deleted: boolean }>(`/api/parts/${id}`);
}

// ─── Stock locations — ที่เก็บ (คลังกลาง + ของช่าง) ──────────────────────────

/** GET /api/stock/locations (permission: stock:view) */
export function useStockLocations(options: { type?: StockLocationType } = {}) {
  const query = toQuery({ type: options.type });
  return useSWR<StockLocation[]>(`/api/stock/locations${query}`, (url: string) =>
    api.get<{ items: StockLocation[] }>(url).then((r) => r.items),
  );
}

/** POST /api/stock/locations (permission: stock:manage) — สร้างที่เก็บของช่าง */
export function createStockLocation(input: {
  name: string;
  userId: number;
}): Promise<StockLocation> {
  return api.post<StockLocation>('/api/stock/locations', input);
}

// ─── Stock balances & movements — ยอดคงเหลือ + สมุดเคลื่อนไหว ────────────────

/** GET /api/stock/balances (permission: stock:view) */
export function useStockBalances(
  options: { locationId?: number; partId?: number; low?: boolean } = {},
) {
  const query = toQuery({
    locationId: options.locationId,
    partId: options.partId,
    low: options.low ? 'true' : undefined,
  });
  return useSWR<StockBalance[]>(`/api/stock/balances${query}`, (url: string) =>
    api.get<{ items: StockBalance[] }>(url).then((r) => r.items),
  );
}

/** GET /api/stock/movements (permission: stock:view) — paginated ledger */
export function useStockMovements(
  options: {
    partId?: number;
    locationId?: number;
    type?: StockMovementType;
    maintenanceId?: number;
    page?: number;
    limit?: number;
  } = {},
) {
  const query = toQuery({
    partId: options.partId,
    locationId: options.locationId,
    type: options.type,
    maintenanceId: options.maintenanceId,
    page: options.page,
    limit: options.limit,
  });
  return useSWR<Paginated<StockMovement>>(`/api/stock/movements${query}`, (url: string) =>
    api.get<Paginated<StockMovement>>(url),
  );
}

/** GET /api/stock/low (permission: stock:view) — ของใกล้หมดในคลังกลาง */
export function useLowStock() {
  return useSWR<LowStockItem[]>('/api/stock/low', (url: string) =>
    api.get<{ items: LowStockItem[] }>(url).then((r) => r.items),
  );
}

// ─── Stock mutations — รับเข้า/โอน/ปรับยอด (permission: stock:manage) ─────────

/** POST /api/stock/receive */
export function receiveStock(input: StockReceiveInput): Promise<StockMovement> {
  return api.post<StockMovement>('/api/stock/receive', input);
}

/** POST /api/stock/transfer */
export function transferStock(input: StockTransferInput): Promise<{ items: StockMovement[] }> {
  return api.post<{ items: StockMovement[] }>('/api/stock/transfer', input);
}

/** POST /api/stock/adjust */
export function adjustStock(input: StockAdjustInput): Promise<StockMovement> {
  return api.post<StockMovement>('/api/stock/adjust', input);
}

// ─── Claims — บันทึกการเคลมอะไหล่ ────────────────────────────────────────────

/** GET /api/claims (permission: stock:view) */
export function useClaims(options: { status?: string; partId?: number } = {}) {
  const query = toQuery({ status: options.status, partId: options.partId });
  return useSWR<ClaimRecord[]>(`/api/claims${query}`, (url: string) =>
    api.get<{ items: ClaimRecord[] }>(url).then((r) => r.items),
  );
}

/** POST /api/claims (permission: stock:manage) */
export function createClaim(input: ClaimInput): Promise<ClaimRecord> {
  return api.post<ClaimRecord>('/api/claims', input);
}

/** PATCH /api/claims/[id] (permission: stock:manage) */
export function updateClaim(
  id: number,
  input: { status?: string; receivedAt?: string; note?: string },
): Promise<ClaimRecord> {
  return api.patch<ClaimRecord>(`/api/claims/${id}`, input);
}
