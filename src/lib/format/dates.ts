import { INTL_LOCALE, TIME_ZONE } from "@/lib/i18n/intl-locale";
import type { AppLocale } from "@/lib/i18n/locales";
import { type AmmanClock, midnightOf } from "./calendar";

// BR-03: the Gregorian calendar in each language's formatting locale, so Arabic takes Levantine month
// names with Western digits, "18 تشرين الأول 2026", and English "18 Oct 2026". A moment shows as
// Amman sees it. A calendar date, which Postgres stores with no time or zone, shows as stored.
//
// Each format is assembled from formatToParts, with the parts in a fixed order joined by spaces,
// rather than taken from format(): WebKit puts "،" after an Arabic month (D-040), and the server and
// every browser must write the same text, or hydration fails.
//
// A date is text in its language, so it reads in that language's direction, never in a
// left-to-right isolate as a number does (DESIGN §9.4): in one, "18 تشرين الأول 2026" reads as
// month, year, day.

/** A moment, or a calendar date as Postgres's date type gives it: 2026-10-18 */
export type DateValue = Date | string;

// English shortens the month and Arabic spells it out, as BR-03's examples do
const MONTH = { ar: "long", en: "short" } as const satisfies Record<AppLocale, Intl.DateTimeFormatOptions["month"]>;
// A short day of the week where a date is short, as a viewing day's chip: English shortens it, and
// Arabic keeps its names, which have no short form
const SHORT_WEEKDAY = { ar: "long", en: "short" } as const satisfies Record<
  AppLocale,
  Intl.DateTimeFormatOptions["weekday"]
>;

// What joins a day to its time (DESIGN §9.3's {slot}): the Arabic comma in Arabic
const DAY_TIME_SEPARATOR = { ar: "، ", en: ", " } as const satisfies Record<AppLocale, string>;

// Building a formatter is slow, so each locale, zone and style keeps one
const formats = new Map<string, Intl.DateTimeFormat>();

/** The instant to format and the zone to read it in */
function instantOf(value: DateValue): { instant: Date; timeZone: string } {
  if (typeof value !== "string") {
    if (Number.isNaN(value.getTime())) throw new RangeError("Can't format an invalid date");
    return { instant: value, timeZone: TIME_ZONE };
  }
  // A calendar date at its midnight in UTC, read there, so it shows as stored
  return { instant: new Date(midnightOf(value)), timeZone: "UTC" };
}

/** The value's parts of these types, in this order, joined by the separator */
function assemble(
  value: DateValue,
  locale: AppLocale,
  options: Intl.DateTimeFormatOptions,
  order: Intl.DateTimeFormatPartTypes[],
  separator: string,
): string {
  const { instant, timeZone } = instantOf(value);
  const key = `${locale} ${timeZone} ${JSON.stringify(options)}`;
  let formatter = formats.get(key);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat(INTL_LOCALE[locale], { ...options, timeZone });
    formats.set(key, formatter);
  }
  const parts = formatter.formatToParts(instant);
  return order
    .map((type) => {
      const part = parts.find((candidate) => candidate.type === type);
      if (part === undefined) throw new Error(`${INTL_LOCALE[locale]} wrote no ${type} for ${JSON.stringify(options)}`);
      return part.value;
    })
    .join(separator);
}

/** A day (BR-03): 18 Oct 2026, or 18 تشرين الأول 2026 */
export function formatDate(value: DateValue, locale: AppLocale): string {
  return assemble(
    value,
    locale,
    { day: "numeric", month: MONTH[locale], year: "numeric" },
    ["day", "month", "year"],
    " ",
  );
}

/** A month and year, as the Journey dates its places: Mar 2024, or آذار 2024 */
export function formatMonthYear(value: DateValue, locale: AppLocale): string {
  return assemble(value, locale, { month: MONTH[locale], year: "numeric" }, ["month", "year"], " ");
}

/** A moment's time of day in Amman, on the 24-hour clock in both languages (DESIGN §9.5): 09:30, 17:00 */
export function formatTime(value: Date, locale: AppLocale): string {
  // h23, as the Arabic locale's own clock is 12-hour ("8:30 م", D-040)
  return assemble(value, locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, ["hour", "minute"], ":");
}

/** A minute of the day on the 24-hour clock (DESIGN §9.5), as opening hours count them: 540 is 09:00 */
export function formatMinute(minute: number): string {
  if (!Number.isInteger(minute) || minute < 0 || minute >= 24 * 60)
    throw new RangeError(`${minute} is no minute of a day`);
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

/** A calendar date's day of the week, in full: Saturday, or السبت */
export function formatWeekday(date: string, locale: AppLocale): string {
  return assemble(date, locale, { weekday: "long" }, ["weekday"], " ");
}

/** A calendar date with its day of the week: Saturday 18 Oct, or السبت 18 تشرين الأول */
export function formatWeekdayDate(date: string, locale: AppLocale): string {
  return assemble(
    date,
    locale,
    { weekday: "long", day: "numeric", month: MONTH[locale] },
    ["weekday", "day", "month"],
    " ",
  );
}

/** A calendar date's day of the month, as a viewing day's chip shows it after today or tomorrow: 18 */
export function formatDayOfMonth(date: string, locale: AppLocale): string {
  return assemble(date, locale, { day: "numeric" }, ["day"], " ");
}

/** A calendar date's month, as a viewing day's chip names it to a screen reader: Oct, or تشرين الأول */
export function formatMonth(date: string, locale: AppLocale): string {
  return assemble(date, locale, { month: MONTH[locale] }, ["month"], " ");
}

/** A calendar date in short, its day of the week and of the month, as a viewing day's chip: Sat 18, or السبت 18 */
export function formatShortDay(date: string, locale: AppLocale): string {
  return assemble(date, locale, { weekday: SHORT_WEEKDAY[locale], day: "numeric" }, ["weekday", "day"], " ");
}

/** DESIGN §9.3's {slot}, a day and a time on Amman's clock: Saturday 18 Oct, 17:00, or السبت 18 تشرين الأول، 17:00 */
export function formatSlot({ date, minute }: AmmanClock, locale: AppLocale): string {
  return `${formatWeekdayDate(date, locale)}${DAY_TIME_SEPARATOR[locale]}${formatMinute(minute)}`;
}

/** A length of time in minutes and seconds, as an audio player shows it (DESIGN §9.5): 0:12, 3:05 */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError(`Can't show ${seconds} s as a duration`);
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
