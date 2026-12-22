'use client';

import useSWR from 'swr';

import { api } from '@/lib/api';
import type { ReportSummary } from '@/lib/types';

/** GET /api/reports/summary (auth) — ข้อมูลสรุปรายงานทุกโมดูล */
export function useReportSummary() {
  return useSWR<ReportSummary>('/api/reports/summary', (url: string) =>
    api.get<ReportSummary>(url),
  );
}
