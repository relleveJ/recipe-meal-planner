/**
 * Pure, timezone-safe date helpers. All dates are "YYYY-MM-DD" strings.
 * UTC arithmetic only — no local timezone dependency.
 */

/** Parse a "YYYY-MM-DD" string into a UTC Date at midnight. */
function toUTC(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** Format a UTC Date back to "YYYY-MM-DD". */
function fmt(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Return the Monday of the week that contains `date`. */
export function mondayOf(date: string): string {
  const d = toUTC(date);
  // getUTCDay(): 0 = Sunday, 1 = Monday, …, 6 = Saturday
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return fmt(d);
}

/** Add `n` days to a date string. */
export function addDays(date: string, n: number): string {
  const d = toUTC(date);
  d.setUTCDate(d.getUTCDate() + n);
  return fmt(d);
}

/** Return the 7 dates of the week starting on `weekStart` (a Monday). */
export function weekDates(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}
