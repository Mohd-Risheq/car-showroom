import type { ReactNode } from "react";
import { Figures } from "@/components/ui/figures";
import { cn } from "@/lib/class-names";
import { addDays, ammanDate } from "@/lib/format/calendar";
import { formatMinute, formatWeekday, formatWeekdayDate } from "@/lib/format/dates";
import { type OpeningHours, type OpenStatus, openStatus } from "@/lib/hours/schedule";
import type { AppLocale } from "@/lib/i18n/locales";
import { fillSlots } from "@/lib/i18n/slot";

// FR-27.1: whether the showroom is open at a moment, as the footer says it with the week's hours
// and More ways under Request a viewing (FR-25.3): open now, or closed and when it next opens,
// within 14 days (BR-32): today, tomorrow, on a day of the week, or a week or more ahead on a day
// and its date, where the day alone would read as this week's. A dot leads it, filled in --ink
// while open and a ring in --muted while closed, so the state shows in its shape and not by colour
// alone. It reads the visitor's clock, so the browser alone writes it.

/** The status line's words, from the catalogs */
export type OpenStatusWords = {
  readonly openNow: string;
  /** visit.closedOpens, its day at slotAt(0) and its time at slotAt(1) */
  readonly closedOpens: string;
  /** visit.closedDay, where the showroom opens on none of the next 14 days */
  readonly closed: string;
  readonly today: string;
  readonly tomorrow: string;
};

type OpenStatusLineProps = {
  opening: OpeningHours;
  now: Date;
  locale: AppLocale;
  words: OpenStatusWords;
  className?: string;
};

export function OpenStatusLine({ opening, now, locale, words, className }: OpenStatusLineProps) {
  const status = openStatus(opening, now);
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span
        aria-hidden="true"
        className={cn("size-2.5 shrink-0 rounded-full border-2", status.open ? "border-ink bg-ink" : "border-muted")}
      />
      <span>{statusLine(status, ammanDate(now), locale, words)}</span>
    </span>
  );
}

/** Open now, or when the showroom next opens, or closed */
function statusLine(status: OpenStatus, today: string, locale: AppLocale, words: OpenStatusWords): ReactNode {
  if (status.open) return words.openNow;
  if (status.opens === null) return words.closed;
  const { date, minute } = status.opens;
  const time = <Figures key="time">{formatMinute(minute)}</Figures>;
  return fillSlots(words.closedOpens, [dayName(date, today, locale, words), time]);
}

/**
 * The day the showroom opens, as the line says it: today, tomorrow, its day of the week within the
 * week, or its day and date from a week ahead
 */
function dayName(date: string, today: string, locale: AppLocale, words: OpenStatusWords): string {
  if (date === today) return words.today;
  if (date === addDays(today, 1)) return words.tomorrow;
  return date < addDays(today, 7) ? formatWeekday(date, locale) : formatWeekdayDate(date, locale);
}
