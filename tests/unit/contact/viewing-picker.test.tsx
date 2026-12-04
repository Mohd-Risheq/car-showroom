import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { whatsappHref } from "@/features/contact/domain/links";
import { composeMessage } from "@/features/contact/domain/message";
import { type Choice, NO_CHOICE, ViewingPicker } from "@/features/contact/ui/viewing-picker";
import {
  formatDayOfMonth,
  formatMonth,
  formatMonthYear,
  formatShortDay,
  formatSlot,
  formatWeekdayDate,
} from "@/lib/format/dates";
import { type ContactChanges, sheetFor, TEST_WHATSAPP } from "../../support/car-contact";
import { CATALOGS } from "../../support/catalogs";
import { controlsIn, decoded, textOf } from "../../support/markup";

// FR-25.4's viewing request: the next 7 open days as choice chips, today's and tomorrow's tagged,
// then the chosen day's 1-hour slots, nothing chosen at first; the choice read back as the message
// says it, and Send, inert until a slot is chosen, then opening WhatsApp with the message (BR-13),
// or in a demo showing it (BR-14)

/** Saturday 5 December 2026, 10:00 in Amman */
const AT = new Date("2026-12-05T07:00:00Z");

function render(choice: Choice = NO_CHOICE, changes: ContactChanges = {}) {
  const sheet = sheetFor(undefined, "en", changes);
  const ignore = () => undefined;
  return renderToStaticMarkup(
    <ViewingPicker sheet={sheet} at={AT} choice={choice} onChoose={ignore} onPreview={ignore} onLeave={ignore} />,
  );
}

/** Each set's chips: its legend, and each chip's words and whether it is chosen */
const setsOf = (html: string) =>
  Array.from(
    html.matchAll(/<fieldset><legend[^>]*>([\s\S]*?)<\/legend>([\s\S]*?)<\/fieldset>/g),
    ([, legend = "", chips = ""]) => ({
      legend: decoded(textOf(legend)),
      chips: Array.from(
        chips.matchAll(/<label[^>]*>(<input [^>]*>)([\s\S]*?)<\/label>/g),
        ([, input = "", label = ""]) => ({
          words: decoded(textOf(label)),
          chosen: input.includes("checked"),
        }),
      ),
    }),
  );

/** A day's chip as it reads: its weekday or its tag, its day of the month, and its month */
const day = (date: string, tag?: string) =>
  `${tag === undefined ? formatShortDay(date, "en") : `${tag} ${formatDayOfMonth(date, "en")}`} ${formatMonth(date, "en")}`;

const { visit, viewing } = CATALOGS.en;

describe("the viewing request", () => {
  it("offers the next 7 open days, today's and tomorrow's tagged, nothing chosen and no times yet", () => {
    const sets = setsOf(render());
    expect(sets).toHaveLength(1);
    expect(sets[0]?.legend).toBe(`${viewing.day}${formatMonthYear("2026-12-05", "en")}`);
    expect(sets[0]?.chips).toStrictEqual(
      [
        day("2026-12-05", visit.today),
        day("2026-12-06", visit.tomorrow),
        day("2026-12-07"),
        day("2026-12-08"),
        day("2026-12-09"),
        day("2026-12-10"),
        // Friday the 11th is closed
        day("2026-12-12"),
      ].map((words) => ({ words, chosen: false })),
    );
  });

  it("offers a chosen day's slots, today's from an hour ahead, the day ticked", () => {
    const html = render({ date: "2026-12-05", slot: null });
    const [days, times] = setsOf(html);
    expect(days?.chips[0]?.chosen).toBe(true);
    expect(times?.legend).toBe(`${viewing.time}${formatWeekdayDate("2026-12-05", "en")}`);
    expect(times?.chips.map(({ words }) => words)).toStrictEqual([
      "11:00",
      "12:00",
      "13:00",
      "14:00",
      "15:00",
      "16:00",
      "17:00",
      "18:00",
      "19:00",
      "20:00",
    ]);
    expect(html).toMatch(/<label class="[^"]*"><input type="radio"[^>]*checked=""[^>]*\/><svg/);
  });

  it("keeps Send inert, though still in the tab order, until a slot is chosen", () => {
    for (const choice of [NO_CHOICE, { date: "2026-12-06", slot: null }]) {
      const send = controlsIn(render(choice)).find(({ attributes }) => attributes["data-contact-row"] === "send");
      expect(send?.attributes["aria-disabled"]).toBe("true");
      expect(send?.text).toBe(viewing.send);
    }
  });

  it("ticks the chosen day and time, reads the slot back as the message says it, and opens WhatsApp with the message", () => {
    const slot = { date: "2026-12-06", minute: 17 * 60 };
    const html = render({ date: slot.date, slot });
    const chosen = setsOf(html).map(({ chips }) => chips.filter((chip) => chip.chosen).map(({ words }) => words));
    expect(chosen).toStrictEqual([[day("2026-12-06", visit.tomorrow)], ["17:00"]]);
    expect(html).toContain(`<p aria-live="polite" class="min-h-lh type-body">${formatSlot(slot, "en")}</p>`);
    const { viewing: request } = sheetFor();
    const message = composeMessage(request.frame, { ...request.values, slot: formatSlot(slot, "en") });
    const send = controlsIn(html).find(({ attributes }) => attributes["data-contact-row"] === "send");
    expect(send).toMatchObject({
      tag: "a",
      attributes: { href: whatsappHref(TEST_WHATSAPP, message), rel: "noreferrer" },
    });
  });

  it("shows the message in a demo, its Send a button", () => {
    const slot = { date: "2026-12-06", minute: 9 * 60 };
    const send = controlsIn(render({ date: slot.date, slot }, { demo: true })).find(
      ({ attributes }) => attributes["data-contact-row"] === "send",
    );
    expect(send?.tag).toBe("button");
    expect(send?.attributes["aria-disabled"]).toBeUndefined();
  });

  it("says so where no day in reach is open", () => {
    const hours = {
      sat: "closed",
      sun: "closed",
      mon: "closed",
      tue: "closed",
      wed: "closed",
      thu: "closed",
      fri: "closed",
    } as const;
    expect(textOf(render(NO_CHOICE, { settings: { hours } }))).toBe(viewing.none);
  });
});
