// Pure date helpers for the reminder pipeline. All "local" dates are IST
// (UTC+5:30) — HuntBro's launch audience is India-first.
export const DAY_MS = 24 * 60 * 60 * 1000;
export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** IST calendar date (YYYY-MM-DD) for a given instant. */
export function localDateKey(date: Date, offsetMs = IST_OFFSET_MS): string {
  return new Date(date.getTime() + offsetMs).toISOString().slice(0, 10);
}

/** Shift a YYYY-MM-DD key by whole days, rolling across months/years. */
export function addDays(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

/** UTC start/end instants covering one IST calendar day. */
export function localDayRangeUtc(dateKey: string, offsetMs = IST_OFFSET_MS) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const start = new Date(Date.UTC(year, month - 1, day) - offsetMs);
  const end = new Date(start.getTime() + DAY_MS);
  return { start, end };
}
