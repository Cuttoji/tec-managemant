const hits = new Map<string, number[]>();

/**
 * True when `key` already used its `max` tries in the last `minutes`. Counts this try.
 * shortcut: kept in memory for one server process, move to the database if the app runs on several.
 */
export function overLimit(key: string, max: number, minutes: number, now = Date.now()): boolean {
  const since = now - minutes * 60_000;
  const recent = (hits.get(key) ?? []).filter((at) => at > since);
  if (recent.length >= max) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 10_000) {
    for (const [k, times] of hits) if (times.every((at) => at <= now - 3_600_000)) hits.delete(k);
  }
  return false;
}

export const clearLimit = (key: string) => void hits.delete(key);
