import { TIME_ZONE } from "../i18n/intl-locale.ts";

// The calendar date in Amman (BR-03), for the rules that read today's date: a model year at most
// next year (VR-02), a journey month not in the future (VR-14). The seed scripts load it too, so
// it imports other modules by their relative .ts paths. Opening hours read Amman's wall clock
// (BR-32), and step over calendar dates, which Postgres stores with no time or zone.

const CLOCK = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  numberingSystem: "latn",
});

const DAY_MS = 24 * 60 * 60 * 1000;
const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A calendar date's midnight in UTC, where its day is its own: the engine reads 2026-02-30 as 2 March */
export function midnightOf(date: string): number {
  const time = Date.parse(`${date}T00:00:00Z`);
  if (!CALENDAR_DATE.test(date) || Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== date) {
    throw new RangeError(`${date} is not a calendar date (YYYY-MM-DD)`);
  }
  return time;
}

/** A moment on Amman's wall clock: its date, as Postgres's date type writes it, and its minute of the day */
export type AmmanClock = { readonly date: string; readonly minute: number };

/** Amman's wall clock at an instant: 2026-10-18 at minute 720 is noon there */
export function ammanClock(instant: Date): AmmanClock {
  if (Number.isNaN(instant.getTime())) throw new RangeError("Can't read the date of an invalid instant");
  const parts = CLOCK.formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((candidate) => candidate.type === type)?.value ?? "";
  return {
    date: `${part("year")}-${part("month")}-${part("day")}`,
    minute: Number(part("hour")) * 60 + Number(part("minute")),
  };
}

/** The date in Amman at an instant, as Postgres's date type writes it: 2026-10-24 */
export function ammanDate(instant: Date): string {
  return ammanClock(instant).date;
}

/** The calendar date some days after another, or before it for a negative count: 2026-10-18 and 14 give 2026-11-01 */
export function addDays(date: string, days: number): string {
  return new Date(midnightOf(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** The day of the week a calendar date falls on, Sunday 0 to Saturday 6, as Date's getDay counts them */
export function dayOfWeek(date: string): number {
  return new Date(midnightOf(date)).getUTCDay();
}
