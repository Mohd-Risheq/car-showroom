import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { carTitleIn } from "@/features/car-page/domain/title";
import { StickyContact } from "@/features/car-page/ui/sticky-contact";
import { actionsPassed } from "@/features/car-page/ui/sticky-panel";
import { labelLines } from "@/features/contact/domain/label";
import type { PublicCarDTO } from "@/lib/db/public-dto";
import { formatQuantity } from "@/lib/format/units";
import type { AppLocale } from "@/lib/i18n/locales";
import { controlsFor } from "../../support/car-contact";
import { CATALOGS } from "../../support/catalogs";
import { controlsIn, decoded, partOf, textOf } from "../../support/markup";
import { pageCopy } from "../../support/page-copy";
import { escaped } from "../../support/patterns";
import { publicCar } from "../../support/public-car";

// FR-25.8's desktop sticky contact (DESIGN §7.2.3): a panel that hangs from the header once the
// title block's actions have scrolled away, with the car's title and price, its reference from
// 1440 px, a car's customs note under the price (BR-45), and Push to Start, or a sold car's way on
// to similar cars, whose labels the panel breaks onto two lines below 1440 px. Screen readers get
// the title and price as one sentence, then that a sold car is sold, as its struck price shows, then
// the note. When it shows is the observer's (sticky-panel.tsx).

function render(car: PublicCarDTO = publicCar(), locale: AppLocale = "en") {
  return renderToStaticMarkup(<StickyContact car={car} controls={controlsFor(car, locale)} {...pageCopy(locale)} />);
}

/** The panel's words: the screen readers' sentence, the rows they skip, and the note */
const columnOf = (html: string) => partOf(html, /<div class="min-w-0 flex-1">([\s\S]*?)<\/div>/, "column");

/** What shows of the car, which screen readers skip */
const shownOf = (html: string) =>
  Array.from(columnOf(html).matchAll(/<p aria-hidden="true"[^>]*>[\s\S]*?<\/p>/g), ([row]) => row).join("");

describe("the sticky contact", () => {
  it("is the panel the observer shows, its bar in the facts' column", () => {
    const html = render();
    expect(html).toMatch(/^<div data-sticky-contact="true" class="sticky-contact">/);
    expect(html).toContain('<div class="sticky-contact-bar col-span-5 col-start-8">');
  });

  it("tells screen readers the car's title and price, its unit spoken, in one sentence (car.stickyCta)", () => {
    for (const locale of ["ar", "en"] as const) {
      const car = publicCar();
      const { names, t } = pageCopy(locale);
      const sentence = t("car.stickyCta", {
        title: carTitleIn(car, locale),
        price: formatQuantity(car.priceJod, "jod", names, "spoken"),
      });
      expect(decoded(columnOf(render(car, locale))), locale).toMatch(
        new RegExp(`^<p class="sr-only">${escaped(sentence)}</p>`),
      );
    }
  });

  it("tells screen readers a sold car is sold after its title and price, as its struck price shows (WCAG 1.3.1)", () => {
    for (const locale of ["ar", "en"] as const) {
      const car = publicCar({ status: "sold" });
      const { names, t } = pageCopy(locale);
      const sentence = t("car.stickyCta", {
        title: carTitleIn(car, locale),
        price: formatQuantity(car.priceJod, "jod", names, "spoken"),
      });
      expect(decoded(columnOf(render(car, locale))), locale).toMatch(
        new RegExp(`^<p class="sr-only">${escaped(sentence)}</p><p class="sr-only">${escaped(t("car.sold"))}</p>`),
      );
      expect(textOf(shownOf(render(car, locale))), locale).not.toContain(t("car.sold"));
    }
    for (const status of ["published", "reserved"] as const) {
      expect(textOf(columnOf(render(publicCar({ status })))), status).not.toContain(CATALOGS.en.car.sold);
    }
  });

  it("shows the title on a line over the price, and the reference from 1440 px", () => {
    for (const locale of ["ar", "en"] as const) {
      const shown = shownOf(render(publicCar(), locale));
      // The step on the row and the cut on its words: a step's text-wrap turns wrapping back on
      // where it sits, which would undo the cut beside it
      expect(decoded(shown), locale).toContain(
        `<p aria-hidden="true" class="type-small"><span class="block truncate">${carTitleIn(publicCar(), locale)}</span></p>`,
      );
      expect(shown, locale).toContain('<p aria-hidden="true" class="flex items-baseline gap-2 type-body">');
      expect(shown, locale).toContain('<bdi dir="ltr" class="figures">48,500</bdi>');
      expect(shown, locale).toMatch(
        /<span class="hidden shrink-0 type-small text-muted xl:inline">[^<]*<bdi[^>]*>MU-3HK8<\/bdi>/,
      );
    }
  });

  it("says a car's price is before customs, in full on a line of its own under it, while customs aren't paid, sold or not (BR-45)", () => {
    for (const locale of ["ar", "en"] as const) {
      const note = `<p class="sticky-note type-small text-muted">${CATALOGS[locale].car.priceBeforeCustoms}</p>`;
      for (const status of ["published", "sold"] as const) {
        const column = decoded(columnOf(render(publicCar({ customsStatus: "not_cleared", status }), locale)));
        // Last, out of the rows screen readers skip, so they hear it after the sentence
        expect(column.slice(-note.length), `${locale} ${status}`).toBe(note);
      }
      expect(render(publicCar(), locale), locale).not.toContain("sticky-note");
    }
  });

  it("holds Push to Start at 44 px, its label in two halves the panel breaks below 1440 px (FR-25.8)", () => {
    for (const locale of ["ar", "en"] as const) {
      const html = render(publicCar(), locale);
      const [pushToStart, ...more] = controlsIn(html);
      expect(pushToStart?.attributes, locale).toMatchObject({ class: "pts pts-panel", "data-push-to-start": "" });
      expect(pushToStart?.text, locale).toBe(CATALOGS[locale].contact.cta);
      expect(more, locale).toStrictEqual([]);
      const [first, second] = labelLines(CATALOGS[locale].contact.cta);
      expect(decoded(html), locale).toContain(
        `<span class="pts-line">${first}</span> <span class="pts-line">${second}</span>`,
      );
    }
  });

  it("holds a sold car's way on to similar cars in its place, its label in two halves too, beside the price struck through (FR-09.9)", () => {
    for (const locale of ["ar", "en"] as const) {
      const html = render(publicCar({ status: "sold" }), locale);
      const label = CATALOGS[locale].car.findSimilar;
      expect(
        controlsIn(html).map(({ text }) => text),
        locale,
      ).toStrictEqual([label]);
      const [first, second] = labelLines(label);
      const halves = `<span class="similar-line">${first}</span> <span class="similar-line">${second}</span>`;
      // In the span the panel breaks below 1440 px (contact.css)
      expect(decoded(html), locale).toContain(`<span class="similar-label">${halves}</span>`);
      expect(shownOf(html), locale).toContain('<s class="text-muted no-underline">');
      expect(shownOf(html), locale).toContain("line-through decoration-from-font");
    }
    expect(textOf(shownOf(render()))).not.toContain(CATALOGS.en.car.findSimilar);
  });
});

describe("when the sticky contact shows", () => {
  const entry = (isIntersecting: boolean, top: number) => ({
    isIntersecting,
    boundingClientRect: { top } as DOMRectReadOnly,
    // The screen's top, cut down to the panel's bottom
    rootBounds: { top: 108 } as DOMRectReadOnly,
  });

  it("is once the title block's actions have gone up under it", () => {
    expect(actionsPassed([entry(false, 40)])).toBe(true);
  });

  it("isn't while any of them is in view under it, nor while they are still below the screen", () => {
    expect(actionsPassed([entry(true, 90)])).toBe(false);
    expect(actionsPassed([entry(false, 900)])).toBe(false);
    expect(actionsPassed([])).toBe(false);
  });

  it("follows the newest of a batch, which can hold a crossing and its way back", () => {
    expect(actionsPassed([entry(false, 40), entry(true, 120)])).toBe(false);
    expect(actionsPassed([entry(true, 120), entry(false, 40)])).toBe(true);
  });
});
