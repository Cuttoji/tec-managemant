'use client';

import useSWR from 'swr';
import { api } from '@/lib/api';
import type { ImportLog, ListParams, Paginated } from '@/lib/types';
import { buildQuery } from '@/lib/utils';

/** อุปกรณ์ที่ parse ได้จากไฟล์ BRAdmin */
export interface ParsedDevice {
  serial?: string | null;
  node?: string | null;
  model?: string | null;
  location?: string | null;
  pages?: number | null;
}

export interface ImportResult {
  ok: boolean;
  file: string;
  parsed: { devices?: ParsedDevice[] };
  unmatchedCount: number;
}

/** GET /api/import/logs (ADMIN) — backend ตอบ `{ items, total, page, limit }` */
export function useImportLogs(params: ListParams = {}, enabled = true) {
  const key = enabled ? `/api/import/logs${buildQuery(params)}` : null;
  return useSWR<Paginated<ImportLog>>(key, (url: string) =>
    api.get<Paginated<ImportLog>>(url),
  );
}

/** GET /api/import/logs/[id] (ADMIN) */
export function useImportLog(id: number | string | undefined) {
  const key = id != null ? `/api/import/logs/${id}` : null;
  return useSWR<ImportLog>(key, (url: string) => api.get<ImportLog>(url));
}

// ─── Mutations — เรียก api แล้วคืนผล (permission: import:run) ──────────────────

/** POST /api/import/bradmin — body เป็น XML ดิบ */
export function importBradminXml(xml: string): Promise<ImportResult> {
  return api.postText<ImportResult>('/api/import/bradmin', xml, 'application/xml');
}

/** POST /api/import/bradmin/csv — body เป็น CSV ดิบ */
export function importBradminCsv(csv: string): Promise<ImportResult> {
  return api.postText<ImportResult>('/api/import/bradmin/csv', csv, 'text/csv');
}

/** เลือก endpoint + content-type ตามนามสกุลไฟล์ (.csv → csv, อื่น ๆ → xml) */
export function importBradminFile(filename: string, content: string): Promise<ImportResult> {
  return /\.csv$/i.test(filename)
    ? importBradminCsv(content)
    : importBradminXml(content);
}
