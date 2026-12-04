import type { ReactNode } from "react";
import { Figures } from "@/components/ui/figures";
import type { OpeningHours } from "@/lib/hours/schedule";
import { type DayRun, daysOf, weekdayName, weekSummary } from "@/lib/hours/summary";
import type { AppLocale } from "@/lib/i18n/locales";
import { fillSlots } from "@/lib/i18n/slot";
import { OpenNow } from "./open-now";
import type { OpenStatusWords } from "./opening-status";

// DESIGN §7.1.1's hours in the footer's Visit column, under their label: whether the showroom is
// open now, a line the browser writes (open-now.tsx), over the week's hours in short (summary.ts), a
// run of days to a line with its periods beside it, one under another, or Closed, each column as
// wide as its words, so the hours sit by their days however wide the column. The run whose hours
// hold now, today's or the night before's while a period it opened runs past midnight, turns --ink
// once the line is in. The footer shows the usual week: Ramadan's hours and the closures are the
// Visit page's (FR-27), and the open-now line keeps to them (BR-32).

export type FooterHoursWords = OpenStatusWords & {
  /** footer.hours */
  readonly title: string;
  /** format.range, its ends at slotAt(0) and slotAt(1) */
  readonly range: string;
};

type FooterHoursProps = { opening: OpeningHours; locale: AppLocale; words: FooterHoursWords };

export function FooterHours({ opening, locale, words }: FooterHoursProps) {
  const { title, range, ...status } = words;
  return (
    <div data-hours className="mt-4">
      <h3 className="type-small font-medium text-muted">{title}</h3>
      <OpenNow opening={opening} locale={locale} words={status} />
      <dl className="grid grid-cols-[auto_auto] justify-start gap-x-6 gap-y-1 type-small text-muted">
        {weekSummary(opening.hours).map((run) => (
          <div key={run.first} data-days={daysOf(run).join(" ")} className="contents data-today:text-ink">
            <dt className="col-start-1">{daysName(run, locale, range)}</dt>
            {run.hours === "closed" ? (
              <dd className="col-start-2">{words.closed}</dd>
            ) : (
              run.hours.map(({ open, close }) => (
                <dd key={open} className="col-start-2">
                  {fillSlots(range, [<Figures key="open">{open}</Figures>, <Figures key="close">{close}</Figures>])}
                </dd>
              ))
            )}
          </div>
        ))}
      </dl>
    </div>
  );
}

/** A run's days: its day alone, or its first and last as a range */
function daysName({ first, last }: DayRun, locale: AppLocale, range: string): ReactNode {
  const from = weekdayName(first, locale);
  return first === last ? from : fillSlots(range, [from, weekdayName(last, locale)]);
}
