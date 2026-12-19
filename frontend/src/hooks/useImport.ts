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
  ip?: string | null;
  mac?: string | null;
  pages?: number | null;
  pagesBw?: number | null;
  pagesColor?: number | null;
}

export interface ImportResult {
  ok: boolean;
  file: string;
  parsed: { devices?: ParsedDevice[] };
  unmatchedCount: number;
}

/** อุปกรณ์ที่จับคู่กับครุภัณฑ์ในระบบได้ (ผลจาก preview) */
export interface ImportPreviewDevice {
  serial: string;
  assetId: number;
  assetTag: string | null;
  model: string | null;
  location: string | null;
  pages: number | null;
  pagesBw: number | null;
  pagesColor: number | null;
  previousTotal: number | null;
  previousBw: number | null;
  previousColor: number | null;
  isDecrease: boolean;
  isMismatch: boolean;
}

/** อุปกรณ์ที่จับคู่ด้วย serial ไม่พบในระบบ */
export interface ImportPreviewUnmatched {
  serial: string;
  model: string | null;
  location: string | null;
  pages: number | null;
}

/** ผลตรวจสอบไฟล์ก่อนยืนยัน (POST …?preview=1) */
export interface ImportPreview {
  ok: true;
  preview: true;
  total: number;
  matched: ImportPreviewDevice[];
  unmatched: ImportPreviewUnmatched[];
  decreases: ImportPreviewDevice[];
  mismatches: ImportPreviewDevice[];
  noSerial: number;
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

/** เลือก endpoint + content-type ตามนามสกุลไฟล์ (.csv → csv, อื่น ๆ → xml) */
function endpointFor(filename: string): { path: string; contentType: string } {
  return /\.csv$/i.test(filename)
    ? { path: '/api/import/bradmin/csv', contentType: 'text/csv' }
    : { path: '/api/import/bradmin',     contentType: 'application/xml' };
}

/** POST /api/import/bradmin*?preview=1 — ตรวจสอบ + จับคู่ก่อนยืนยัน (ไม่บันทึก) */
export function previewBradminFile(filename: string, content: string): Promise<ImportPreview> {
  const { path, contentType } = endpointFor(filename);
  return api.postText<ImportPreview>(`${path}?preview=1`, content, contentType);
}

/**
 * POST /api/import/bradmin* — บันทึกจริงเป็น PageCounterLog source BRADMIN_IMPORT
 * `recordedAt` (ISO date-time หรือ YYYY-MM-DD) จะกำหนดเวลาบันทึกของทุกรายการ
 */
export function commitBradminFile(
  filename: string,
  content: string,
  options: { recordedAt?: string } = {},
): Promise<ImportResult> {
  const { path, contentType } = endpointFor(filename);
  const qs = options.recordedAt
    ? `?recordedAt=${encodeURIComponent(options.recordedAt)}`
    : '';
  return api.postText<ImportResult>(`${path}${qs}`, content, contentType);
}
