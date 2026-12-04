import type { PublicSettingsDTO } from "@/lib/db/public-dto";
import { type AmmanClock, addDays, ammanClock, dayOfWeek } from "@/lib/format/calendar";
import type { RamadanSchedule, WeeklyHours } from "@/lib/validation/settings";

// BR-32's opening hours, read on Amman's wall clock: the periods a date opens, whether the showroom
// is open at a moment, and when it next opens (FR-27.1). The car page's viewing slots (FR-25.4),
// the footer, the home page and the Visit page share them. A closure overrides everything, then
// Ramadan's hours on the dates inside its range, then the weekly schedule. A period that runs
// overnight belongs to the day it opens, into the next day's first hours, so a closure shuts its
// own date's periods and leaves the night before's alone. A period is open from its opening minute
// up to its closing one: 09:00 to 21:00 is closed at 21:00.

/** A day of the schedule's week, Saturday first */
export type Weekday = keyof WeeklyHours;

/** The dealer's settings BR-32 reads */
export type OpeningHours = {
  readonly hours: WeeklyHours;
  readonly ramadan: RamadanSchedule | null;
  readonly closures: readonly { readonly date: string }[];
};

/** The settings' opening hours, the closures without their notes, which BR-32 doesn't read */
export function openingHours({
  hours,
  ramadan,
  closures,
}: Pick<PublicSettingsDTO, "hours" | "ramadan" | "closures">): OpeningHours {
  return { hours, ramadan, closures: closures.map(({ date }) => ({ date })) };
}

/** A period as minutes from its date's midnight, its close past 1440 when it runs overnight */
export type Span = { readonly open: number; readonly close: number };

/** BR-32: how many days ahead the next opening is looked for */
export const OPENS_WITHIN_DAYS = 14;

export const DAY_MINUTES = 24 * 60;

// In Date's getDay order, Sunday first
const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const satisfies readonly Weekday[];

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** The schedule's day a calendar date falls on */
export function weekdayOf(date: string): Weekday {
  const weekday = WEEKDAYS[dayOfWeek(date)];
  if (weekday === undefined) throw new RangeError(`${date} has no day of the week`);
  return weekday;
}

/** The week a date reads: Ramadan's on the dates inside its range, else the usual one */
export function weekOn(
  opening: OpeningHours,
  date: string,
): { readonly hours: WeeklyHours; readonly ramadan: boolean } {
  const { ramadan } = opening;
  return ramadan !== null && ramadan.start <= date && date <= ramadan.end
    ? { hours: ramadan.hours, ramadan: true }
    : { hours: opening.hours, ramadan: false };
}

/** The periods a date opens, earliest first: none on a closure or a closed day */
export function spansOn(opening: OpeningHours, date: string): Span[] {
  if (opening.closures.some((closure) => closure.date === date)) return [];
  const periods = weekOn(opening, date).hours[weekdayOf(date)];
  if (periods === "closed") return [];
  return periods
    .map(({ open, close, overnight }) => ({
      open: minutesOf(open),
      close: minutesOf(close) + (overnight ? DAY_MINUTES : 0),
    }))
    .sort((first, second) => first.open - second.open);
}

/** FR-27.1: open at the moment, or closed, with the next opening within 14 days, or none */
export type OpenStatus = { readonly open: true } | { readonly open: false; readonly opens: AmmanClock | null };

export function openStatus(opening: OpeningHours, now: Date): OpenStatus {
  const clock = ammanClock(now);
  const { date, minute } = clock;
  const today = spansOn(opening, date).some(({ open, close }) => open <= minute && minute < close);
  return lastNightRuns(opening, date, minute) || today
    ? { open: true }
    : { open: false, opens: nextOpening(opening, clock) };
}

/** Whether a period the night before opened still runs at the minute of the date */
export function lastNightRuns(opening: OpeningHours, date: string, minute: number): boolean {
  return spansOn(opening, addDays(date, -1)).some(({ close }) => minute < close - DAY_MINUTES);
}

/** The first period to open after the clock's minute, today or on one of the next 14 days */
function nextOpening(opening: OpeningHours, { date, minute }: AmmanClock): AmmanClock | null {
  for (let offset = 0; offset <= OPENS_WITHIN_DAYS; offset += 1) {
    const day = addDays(date, offset);
    const span = spansOn(opening, day).find(({ open }) => offset > 0 || open > minute);
    if (span !== undefined) return { date: day, minute: span.open };
  }
  return null;
}
