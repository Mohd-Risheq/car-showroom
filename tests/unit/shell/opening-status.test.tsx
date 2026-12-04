import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OpenStatusLine } from "@/features/shell/ui/opening-status";
import { addDays } from "@/lib/format/calendar";
import { formatWeekday, formatWeekdayDate } from "@/lib/format/dates";
import type { OpeningHours } from "@/lib/hours/schedule";
import type { AppLocale } from "@/lib/i18n/locales";
import { fillSlots } from "@/lib/i18n/slot";
import { sheetFor, TEST_WEEK } from "../../support/car-contact";
import { textOf } from "../../support/markup";

// FR-27.1: whether the showroom is open at a moment, as the footer and More ways say it: open now,
// or closed and when it next opens, today, tomorrow, on a day of the week within the week ahead, or
// further on that day with its date, within 14 days (BR-32), after a dot filled while open and
// hollow while closed, so the state shows in its shape too

const OPENING: OpeningHours = { hours: TEST_WEEK, ramadan: null, closures: [] };

const render = (now: string, locale: AppLocale = "en", opening: OpeningHours = OPENING) =>
  renderToStaticMarkup(
    <OpenStatusLine opening={opening} now={new Date(now)} locale={locale} words={sheetFor(undefined, locale).words} />,
  );

/** The line closed, opening on the day at the time, as the language says it */
const closedOpens = (locale: AppLocale, day: string, time: string) =>
  textOf(renderToStaticMarkup(<>{fillSlots(sheetFor(undefined, locale).words.closedOpens, [day, time])}</>));

describe("the open status", () => {
  it("is open now, after a filled dot, while the showroom is open", () => {
    for (const locale of ["ar", "en"] as const) {
      // Saturday 10:00 in Amman
      const html = render("2026-12-05T07:00:00Z", locale);
      expect(html, locale).toContain('class="size-2.5 shrink-0 rounded-full border-2 border-ink bg-ink"');
      expect(textOf(html), locale).toBe(sheetFor(undefined, locale).words.openNow);
    }
  });

  it("says when it opens, today, tomorrow or on a day of the week, after a hollow dot", () => {
    // 08:00, 22:00 on Saturday, and 22:00 on Thursday, before the closed Friday
    const html = render("2026-12-05T05:00:00Z");
    expect(html).toContain('class="size-2.5 shrink-0 rounded-full border-2 border-muted"');
    const { today, tomorrow } = sheetFor().words;
    expect(textOf(html)).toBe(closedOpens("en", today, "09:00"));
    expect(textOf(render("2026-12-05T19:00:00Z"))).toBe(closedOpens("en", tomorrow, "09:00"));
    // 01:30 on Sunday in Amman, still Saturday in UTC: today is Amman's
    expect(textOf(render("2026-12-05T22:30:00Z"))).toBe(closedOpens("en", today, "09:00"));
    expect(textOf(render("2026-12-10T19:00:00Z", "ar"))).toBe(
      closedOpens("ar", formatWeekday("2026-12-12", "ar"), "09:00"),
    );
  });

  it("names the date with the day a week or more ahead, where the day alone would read as this week's", () => {
    // Sunday 20 December at 22:00, the showroom closed from the Monday for 9, 6 and 4 days
    const closedFor = (days: number) => ({
      ...OPENING,
      closures: Array.from({ length: days }, (_, day) => ({ date: addDays("2026-12-21", day) })),
    });
    for (const locale of ["ar", "en"] as const) {
      // Wednesday 30 December, 10 days ahead, and Sunday 27, 7 days ahead
      expect(textOf(render("2026-12-20T19:00:00Z", locale, closedFor(9))), locale).toBe(
        closedOpens(locale, formatWeekdayDate("2026-12-30", locale), "09:00"),
      );
      expect(textOf(render("2026-12-20T19:00:00Z", locale, closedFor(6))), locale).toBe(
        closedOpens(locale, formatWeekdayDate("2026-12-27", locale), "09:00"),
      );
      // Saturday 26 December, 6 days ahead, past the closures and the closed Friday
      expect(textOf(render("2026-12-20T19:00:00Z", locale, closedFor(4))), locale).toBe(
        closedOpens(locale, formatWeekday("2026-12-26", locale), "09:00"),
      );
    }
  });

  it("sets the time in figures, as Martian Mono has none in Arabic", () => {
    expect(render("2026-12-05T05:00:00Z", "ar")).toMatch(/<bdi dir="ltr" class="figures">09:00<\/bdi>/);
  });

  it("says closed where the showroom opens on none of the next 14 days", () => {
    const hours = {
      sat: "closed",
      sun: "closed",
      mon: "closed",
      tue: "closed",
      wed: "closed",
      thu: "closed",
      fri: "closed",
    } as const;
    expect(textOf(render("2026-12-05T07:00:00Z", "en", { ...OPENING, hours }))).toBe(sheetFor().words.closed);
  });
});
