/** Thailand is UTC+7 all year. `Day` is a Thai calendar day, stored as UTC midnight. */
export const THAI_OFFSET = 7 * 3_600_000;
export const DAY = 86_400_000;

/** The Thai calendar day of an instant, YYYY-MM-DD. */
export const thaiDay = (at: Date = new Date()) => new Date(at.getTime() + THAI_OFFSET).toISOString().slice(0, 10);

export const parseDay = (day: string) => new Date(`${day}T00:00:00.000Z`);
export const today = () => parseDay(thaiDay());
export const addDays = (day: Date, days: number) => new Date(day.getTime() + days * DAY);

/** A stored day for <input type="date">. */
export const dayValue = (day: Date | null | undefined) => day?.toISOString().slice(0, 10) ?? '';

/** Takes an instant or a `Day`: UTC midnight is 7:00 the same day in Thailand. */
export const showDay = (at: Date | null | undefined, month: 'short' | 'long' = 'short') =>
  at ? at.toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month, year: 'numeric' }) : '';

export const showTime = (at: Date | null | undefined) =>
  at
    ? at.toLocaleString('th-TH', {
        timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit',
      })
    : '';

export interface Month {
  key: string; // YYYY-MM
  start: Date; // first instant, Thai time
  end: Date; // first instant of the next month
  firstDay: Date; // as a Day
  lastDay: Date;
}

export const monthOf = (at: Date) => thaiDay(at).slice(0, 7);
export const thisMonth = () => monthOf(new Date());

/** The month `by` months later, or earlier when negative. */
export function shiftMonth(key: string, by: number) {
  const [y, m] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

/** null when the text is not a month. */
export function parseMonth(raw: string | null | undefined): Month | null {
  const match = /^(20\d{2})-(0[1-9]|1[0-2])$/.exec(raw ?? '');
  if (!match) return null;
  const [year, month] = [Number(match[1]), Number(match[2]) - 1];
  return {
    key: match[0],
    start: new Date(Date.UTC(year, month, 1, -7)),
    end: new Date(Date.UTC(year, month + 1, 1, -7)),
    firstDay: new Date(Date.UTC(year, month, 1)),
    lastDay: new Date(Date.UTC(year, month + 1, 0)),
  };
}

export const showMonth = (key: string) =>
  parseDay(`${key}-01`).toLocaleDateString('th-TH', { timeZone: 'UTC', month: 'long', year: 'numeric' });

export const showShortMonth = (key: string) => parseDay(`${key}-01`).toLocaleDateString('th-TH', { timeZone: 'UTC', month: 'short' });
