import type { Locale } from "@/config/i18n";
import { defaultTimeZone, intlLocale } from "./intl";
import { stripBidiMarks } from "./money";

/** Day index used across the app and database: 0 = Sunday … 6 = Saturday. */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Israeli week order (Sunday first). */
export const DAYS_OF_WEEK: readonly DayOfWeek[] = [0, 1, 2, 3, 4, 5, 6];

/** Parses a "YYYY-MM-DD" date string as a calendar date (no timezone shift). */
export function parseIsoDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new RangeError(`Invalid ISO date: ${value}`);
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
}

/** Formats a calendar date, e.g. "2027-01-10" → "10 يناير 2027". */
export function formatDate(value: string | Date, locale?: Locale): string {
  const date = typeof value === "string" ? parseIsoDate(value) : value;
  return stripBidiMarks(
    new Intl.DateTimeFormat(intlLocale(locale), {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: typeof value === "string" ? "UTC" : defaultTimeZone,
    }).format(date),
  );
}

/** Formats a date range, e.g. "10 يناير – 28 مارس 2027". */
export function formatDateRange(start: string, end: string, locale?: Locale): string {
  return stripBidiMarks(
    new Intl.DateTimeFormat(intlLocale(locale), {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).formatRange(parseIsoDate(start), parseIsoDate(end)),
  );
}

/** Localized weekday name for a day index (0 = Sunday → "الأحد"). */
export function formatDayOfWeek(day: DayOfWeek, locale?: Locale): string {
  // 2023-01-01 was a Sunday; offsetting from it yields the requested weekday.
  const reference = new Date(Date.UTC(2023, 0, 1 + day, 12));
  return new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", timeZone: "UTC" }).format(reference);
}

/** Formats a "HH:MM[:SS]" time as "HH:MM" (24-hour clock, the local convention). */
export function formatTime(value: string): string {
  const match = /^(\d{2}):(\d{2})/.exec(value);
  if (!match) throw new RangeError(`Invalid time: ${value}`);
  return `${match[1]}:${match[2]}`;
}

/** Today's calendar date in the platform time zone, as "YYYY-MM-DD". */
export function todayIsoDate(now: Date = new Date()): string {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: defaultTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Clock time of an instant in the platform time zone, e.g. "14:35". */
export function formatClockTime(value: string | Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: defaultTimeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}

/** Date and clock time of an instant in the platform time zone, e.g. "10 يناير 2027 · 14:35". */
export function formatDateTime(value: string | Date): string {
  return `${formatDate(new Date(value))} · ${formatClockTime(value)}`;
}
