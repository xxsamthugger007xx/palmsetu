import { appLocale } from './locale';
/**
import { appLocale } from './locale';
 * Parses a `YYYY-MM-DD` local-calendar-date string (as returned by
 * localDate fields across this app, e.g. DailyHoroscope.localDate) into a
 * real local Date object.
 *
 * Deliberately NOT `new Date(localDateString)` - that parses the string as
 * UTC midnight, which then renders as the PREVIOUS calendar day in any
 * timezone behind UTC (e.g. "2026-11-10" becomes Nov 9 for a US user) -
 * exactly the "yesterday's guidance shown with today's date" bug this
 * needs to avoid. Splitting the components and using the local Date
 * constructor keeps the calendar date exactly as given, in the device's
 * own local timezone.
 */
export function parseLocalDateString(localDate: string): Date {
  const [y, m, d] = localDate.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Formats a local-calendar date as "Tuesday, 10 November 2026" - the
 * elegant long form used for the Home screen's date header and the Daily
 * Guidance card's date label. Accepts either a real Date (e.g. `new
 * Date()` for "today") or a `YYYY-MM-DD` string (e.g. a DailyHoroscope's
 * own localDate, so the label always reflects the date content was
 * actually generated for, not just whatever "today" happens to be when
 * the card is opened).
 */
export function formatLongDate(localDate: string | Date): string {
  const date = typeof localDate === 'string' ? parseLocalDateString(localDate) : localDate;
  return date.toLocaleDateString(appLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** Formats a real ISO instant (e.g. a server-computed Panchang window's
 * start/end) as a device-local clock time, e.g. "6:42 AM" - the instant
 * itself is absolute (UTC), so this always renders correctly regardless of
 * which timezone the viewing device is in. */
export function formatClockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(appLocale(), { hour: 'numeric', minute: '2-digit' });
}

/** Formats a local-calendar date to "YYYY-MM-DD" - the inverse of
 * parseLocalDateString, used when real date arithmetic (adding/subtracting
 * days) needs to be turned back into the string format every localDate
 * field in this app uses. */
export function toLocalDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Seven real local-calendar dates (`centerDate` -3 to +3) as "YYYY-MM-DD",
 * used by the 7-day horoscope selector strip. Built from a real Date object
 * via parseLocalDateString/toLocalDateString, never UTC-string math, so it
 * can never land on the wrong day in a timezone behind/ahead of UTC. */
export function sevenDayRange(centerDate: string): string[] {
  const center = parseLocalDateString(centerDate);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(center);
    d.setDate(d.getDate() + (i - 3));
    return toLocalDateString(d);
  });
}
