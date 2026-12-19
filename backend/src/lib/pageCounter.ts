/**
 * pageCounter.ts — shared helpers for manual page-counter entry (Phase 2.4).
 */
import { ApiError } from './apiAuth';

export interface PageCounterSplit {
  totalBw: number;
  totalColor: number;
}

/**
 * Normalise the black/white + colour split for a reading.
 *  - neither value supplied → totalBw = total, totalColor = 0 (monochrome)
 *  - a colour value given    → totalBw = total - totalColor (or the supplied bw)
 * Throws 400 when the supplied split does not add up to `total`.
 */
export function normalizePageCounterSplit(
  total: number,
  totalBw?: number | null,
  totalColor?: number | null,
): PageCounterSplit {
  if (totalColor == null && totalBw == null) {
    return { totalBw: total, totalColor: 0 };
  }
  const color = totalColor ?? total - (totalBw as number);
  const bw = totalBw ?? total - color;
  if (bw < 0 || color < 0 || bw + color !== total) {
    throw new ApiError(400, `totalBw + totalColor must equal total (${total})`);
  }
  return { totalBw: bw, totalColor: color };
}

/** true when `date` falls before the start of today (server local time). */
export function isBackdated(date: Date): boolean {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  return date.getTime() < startOfToday.getTime();
}

/** Latest BW / colour values from a counter row (null-safe). */
export function splitOf(row: { total: number; totalBw: number | null; totalColor: number | null }) {
  return {
    total: row.total,
    totalBw: row.totalBw ?? row.total,
    totalColor: row.totalColor ?? 0,
  };
}
