/** Calendar day in Europe/Warsaw, as YYYY-MM-DD. */

const WARSAW_DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Warsaw',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function warsawDay(ms: number): string {
  return WARSAW_DAY.format(new Date(ms));
}

/** Shift a YYYY-MM-DD calendar date by whole days. Independent of DST. */
export function addCalendarDays(ymd: string, delta: number): string {
  const year = Number(ymd.slice(0, 4));
  const month = Number(ymd.slice(5, 7));
  const day = Number(ymd.slice(8, 10));
  const shifted = new Date(Date.UTC(year, month - 1, day + delta));
  const yyyy = String(shifted.getUTCFullYear()).padStart(4, '0');
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(shifted.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/** Today and the six previous Warsaw calendar days, oldest first. */
export function lastSevenDays(today: string): string[] {
  const days: string[] = [];
  for (let i = 6; i >= 0; i -= 1) days.push(addCalendarDays(today, -i));
  return days;
}
