import { addDays, ammanClock } from "@/lib/format/calendar";
import { formatWeekday } from "@/lib/format/dates";
import type { AppLocale } from "@/lib/i18n/locales";
import type { WeeklyHours } from "@/lib/validation/settings";
import { lastNightRuns, type OpeningHours, type Weekday, weekdayOf, weekOn } from "./schedule";

// The week's hours in short, as the footer shows them (DESIGN §7.1.1) and the Visit page lists them
// (FR-27.1): the schedule's days, Saturday first, in runs of days side by side that keep the same
// hours, so the seed's week reads as Saturday to Thursday, 09:00 to 21:00, and Friday, 14:00 to
// 21:00. A run's periods are in the order they open, however the settings list them. Today's run is
// the one the day of the week falls in on Amman's clock, the night before's while a period it
// opened runs past midnight, as the open-now line has it, on a day the usual week's hours hold.

/** The schedule's week, Saturday first */
export const WEEK = ["sat", "sun", "mon", "tue", "wed", "thu", "fri"] as const satisfies readonly Weekday[];

/** A day's hours: closed, or its periods */
export type DayHours = WeeklyHours[Weekday];

/** Days side by side that keep the same hours: the first and the last, the same day for one alone */
export type DayRun = { readonly first: Weekday; readonly last: Weekday; readonly hours: DayHours };

export function weekSummary(week: WeeklyHours): DayRun[] {
  const runs: DayRun[] = [];
  for (const day of WEEK) {
    const hours = inOrder(week[day]);
    const run = runs.at(-1);
    if (run !== undefined && same(run.hours, hours)) runs[runs.length - 1] = { ...run, last: day };
    else runs.push({ first: day, last: day, hours });
  }
  return runs;
}

/** A Saturday, from which each day of the week falls on a date the formats can name */
const A_SATURDAY = "2026-01-03";

/** A day of the week's name, in full: Saturday, or السبت */
export function weekdayName(day: Weekday, locale: AppLocale): string {
  return formatWeekday(addDays(A_SATURDAY, WEEK.indexOf(day)), locale);
}

/** A run's days, from its first to its last */
export function daysOf({ first, last }: DayRun): Weekday[] {
  return WEEK.slice(WEEK.indexOf(first), WEEK.indexOf(last) + 1);
}

/**
 * The day of the week whose hours hold at a moment in Amman, which the summary's runs hold: the day
 * the moment falls on, or the night before while a period it opened still runs, or none on a
 * closure or inside Ramadan's range, whose hours the summary doesn't show
 */
export function summaryDay(opening: OpeningHours, now: Date): Weekday | null {
  const { date, minute } = ammanClock(now);
  const day = lastNightRuns(opening, date, minute) ? addDays(date, -1) : date;
  if (opening.closures.some((closure) => closure.date === day) || weekOn(opening, day).ramadan) return null;
  return weekdayOf(day);
}

/** The day's periods, earliest first */
function inOrder(hours: DayHours): DayHours {
  return hours === "closed" ? hours : [...hours].sort((first, second) => first.open.localeCompare(second.open));
}

const same = (first: DayHours, second: DayHours) => JSON.stringify(first) === JSON.stringify(second);
