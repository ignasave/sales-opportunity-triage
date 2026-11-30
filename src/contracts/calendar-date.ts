const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Reads a strict `YYYY-MM-DD` calendar date as UTC midnight.
 * Returns null for anything else, including dates that do not exist such as 2026-02-30.
 */
export function parseCalendarDate(text: unknown): Date | null {
  const match = typeof text === 'string' ? CALENDAR_DATE.exec(text) : null;
  if (!match) return null;
  const date = new Date(`${text}T00:00:00.000Z`);
  // JavaScript rolls Feb 30 over to March, so the text must survive a round trip.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(`${text}T`) ? date : null;
}

/** Negative when `a` is earlier than `b`, zero when equal. Both are valid `YYYY-MM-DD` texts. */
export function compareCalendarDates(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
