import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FooterHours, type FooterHoursWords } from "@/features/shell/ui/footer-hours";
import type { AppLocale } from "@/lib/i18n/locales";
import { slotAt } from "@/lib/i18n/slot";
import type { WeeklyHours } from "@/lib/validation/settings";
import { partOf, textOf } from "../../support/markup";
import { translator } from "../../support/page-copy";

// DESIGN §7.1.1's hours in the footer (footer-hours.tsx): their label, the row the open-now line
// comes into, and the week in short, a run of days to a line, each run marked with its days, by
// which the line finds today's

type Period = { open: string; close: string; overnight: boolean };
const period = (open: string, close: string): Period => ({ open, close, overnight: false });
const DAY = [period("09:00", "21:00")];

/** The seed's week: Saturday to Thursday 09:00 to 21:00, and Friday 14:00 to 21:00 */
const SEED_WEEK: WeeklyHours = {
  sat: DAY,
  sun: DAY,
  mon: DAY,
  tue: DAY,
  wed: DAY,
  thu: DAY,
  fri: [period("14:00", "21:00")],
};

/** The words as the footer takes them from the catalog */
function wordsIn(locale: AppLocale): FooterHoursWords {
  const t = translator(locale);
  return {
    title: t("footer.hours"),
    range: t("format.range", { from: slotAt(0), to: slotAt(1) }),
    openNow: t("visit.openNow"),
    closedOpens: t("visit.closedOpens", { day: slotAt(0), time: slotAt(1) }),
    closed: t("visit.closedDay"),
    today: t("visit.today"),
    tomorrow: t("visit.tomorrow"),
  };
}

function render(hours: WeeklyHours = SEED_WEEK, locale: AppLocale = "en") {
  const opening = { hours, ramadan: null, closures: [] };
  return renderToStaticMarkup(<FooterHours opening={opening} locale={locale} words={wordsIn(locale)} />);
}

/** The week's runs: each one's days, and its term and definitions as they read */
function runsIn(html: string) {
  const list = partOf(html, /<dl [^>]*>([\s\S]*)<\/dl>/, "week");
  return Array.from(
    list.matchAll(/<div data-days="([^"]*)" class="contents data-today:text-ink">([\s\S]*?)<\/div>/g),
    ([, days, run = ""]) => ({
      days,
      lines: Array.from(
        run.matchAll(/<(dt|dd) class="col-start-[12]">([\s\S]*?)<\/\1>/g),
        ([, tag, text = ""]) => `${tag} ${textOf(text)}`,
      ),
    }),
  );
}

describe("the footer's hours", () => {
  it("list the week in runs, the days by name and the hours in figures, a run to a line", () => {
    expect(runsIn(render())).toStrictEqual([
      { days: "sat sun mon tue wed thu", lines: ["dt Saturday to Thursday", "dd 09:00 to 21:00"] },
      { days: "fri", lines: ["dt Friday", "dd 14:00 to 21:00"] },
    ]);
    expect(runsIn(render(SEED_WEEK, "ar"))).toStrictEqual([
      { days: "sat sun mon tue wed thu", lines: ["dt من السبت إلى الخميس", "dd من 09:00 إلى 21:00"] },
      { days: "fri", lines: ["dt الجمعة", "dd من 14:00 إلى 21:00"] },
    ]);
    expect(render()).toContain(
      '<bdi dir="ltr" class="figures">09:00</bdi> to <bdi dir="ltr" class="figures">21:00</bdi>',
    );
  });

  it("give each of a day's periods a line of its own, and closed days their word", () => {
    const split = [period("10:00", "15:00"), period("20:30", "23:30")];
    const week = { sat: split, sun: split, mon: split, tue: split, wed: split, thu: split, fri: "closed" } as const;
    expect(runsIn(render(week))).toStrictEqual([
      { days: "sat sun mon tue wed thu", lines: ["dt Saturday to Thursday", "dd 10:00 to 15:00", "dd 20:30 to 23:30"] },
      { days: "fri", lines: ["dt Friday", "dd Closed"] },
    ]);
  });

  it("sit under their label, the open-now line's row between, which shows only with script", () => {
    expect(render()).toMatch(
      /^<div data-hours="true" class="mt-4"><h3 class="type-small font-medium text-muted">Hours<\/h3><div class="flex min-h-11 items-center noscript:hidden"><\/div><dl /,
    );
    expect(render(SEED_WEEK, "ar")).toContain(">ساعات العمل</h3>");
  });
});
