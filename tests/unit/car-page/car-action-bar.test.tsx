import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CarActionBar } from "@/features/car-page/ui/car-action-bar";
import { whatsappHref } from "@/features/contact/domain/links";
import type { PublicCarDTO } from "@/lib/db/public-dto";
import type { AppLocale } from "@/lib/i18n/locales";
import { PRICE_JOD } from "@/lib/validation/bounds";
import {
  type ContactChanges,
  contactPartsFor,
  controlsFor,
  TEST_PHONE,
  TEST_WHATSAPP,
} from "../../support/car-contact";
import { CATALOGS } from "../../support/catalogs";
import { controlsIn, partOf } from "../../support/markup";
import { pageCopy } from "../../support/page-copy";
import { publicCar } from "../../support/public-car";

// FR-02.2's action bar on the car page, below 1024 px (DESIGN §7.1.1): the car's price in Martian
// Mono at the start, with the customs note while customs aren't paid (BR-45), and the car's contact
// at the end, Call beside Push to Start (FR-25). A sold car's bar holds its way on to similar cars
// alone, across the bar, its struck price the title block's (FR-09.9, D-049). The price, its unit and
// the note carry the classes the bar's give-way keys on, and a price of seven figures its own mark
// (contact.css, B5, D-053).

function render(car: PublicCarDTO, locale: AppLocale = "en", changes: ContactChanges = {}) {
  return renderToStaticMarkup(
    <CarActionBar car={car} controls={controlsFor(car, locale, changes)} {...pageCopy(locale)} />,
  );
}

/** The bar's start, which holds the price */
const startOf = (html: string) => partOf(html, /<div class="min-w-0">([\s\S]*?)<\/div><div class="[^"]*">/, "price");

/** What the bar holds */
const partsOf = (html: string) => partOf(html, /^<div [^>]*>([\s\S]*)<\/div>$/, "bar");

/** The bar's end, which holds its actions */
const endOf = (html: string) => partOf(html, /<div class="[^"]*\bshrink-0\b[^"]*">([\s\S]*?)<\/div><\/div>$/, "end");

describe("the car page's action bar", () => {
  it("holds the car's price at its start, in Martian Mono at the lead step with its unit muted at the body step (FR-02.2)", () => {
    for (const locale of ["ar", "en"] as const) {
      const start = startOf(render(publicCar(), locale));
      expect(start, locale).toContain(
        '<p class="bar-price flex flex-wrap items-baseline gap-x-2 type-lead"><span class="quantity"><bdi dir="ltr" class="figures">48,500</bdi>',
      );
      expect(start, locale).toContain(
        `<span aria-hidden="true" class="bar-unit text-muted type-body">${CATALOGS[locale].format.unit.jod}</span>`,
      );
      expect(start, locale).not.toContain("<s>");
      expect(start, locale).not.toContain(CATALOGS[locale].car.priceBeforeCustoms);
    }
  });

  it("marks a price of seven figures, the most a price can be, which gives way sooner (B5)", () => {
    const priceOf = (priceJod: number) => partOf(startOf(render(publicCar({ priceJod }))), /^(<p [^>]*>)/, "price");
    expect(priceOf(999_999)).toBe('<p class="bar-price flex flex-wrap items-baseline gap-x-2 type-lead">');
    expect(priceOf(PRICE_JOD.max)).toBe(
      '<p class="bar-price bar-price-long flex flex-wrap items-baseline gap-x-2 type-lead">',
    );
  });

  it("says the price is before customs while customs aren't paid, in full, on lines the bar makes room for (BR-45)", () => {
    for (const locale of ["ar", "en"] as const) {
      expect(startOf(render(publicCar({ customsStatus: "not_cleared" }), locale)), locale).toContain(
        `<span class="bar-note type-small text-muted">${CATALOGS[locale].car.priceBeforeCustoms}</span>`,
      );
    }
  });

  it("holds a sold car's way on to similar cars alone, the struck price the title block's (FR-09.9, D-049)", () => {
    for (const locale of ["ar", "en"] as const) {
      // The customs note goes with the price, so a car not yet cleared shows the same
      for (const customsStatus of ["cleared", "not_cleared"] as const) {
        const html = render(publicCar({ status: "sold", customsStatus }), locale);
        const link = `<a class="[^"]*" href="/${locale}/cars\\?body=suv&amp;priceMin=38800&amp;priceMax=58200">`;
        expect(partsOf(html), `${locale} ${customsStatus}`).toMatch(
          new RegExp(`^<div class="[^"]*">${link}${CATALOGS[locale].car.findSimilar}</a></div>$`),
        );
      }
    }
  });

  it("holds Call, then Push to Start, which opens WhatsApp with the car's message, for a car on sale or reserved (FR-25)", () => {
    for (const locale of ["ar", "en"] as const) {
      for (const status of ["published", "reserved"] as const) {
        const car = publicCar({ status });
        const message = contactPartsFor(car, locale).sheet?.message ?? "";
        const [call, pushToStart, ...more] = controlsIn(endOf(render(car, locale)));
        expect(call, `${locale} ${status}`).toStrictEqual({
          tag: "a",
          attributes: {
            href: `tel:${TEST_PHONE}`,
            rel: "noreferrer",
            "data-contact-event": "contact_call",
            class: "pressable bar-call",
          },
          text: CATALOGS[locale].contact.call,
        });
        expect(pushToStart?.attributes, `${locale} ${status}`).toStrictEqual({
          href: whatsappHref(TEST_WHATSAPP, message),
          rel: "noreferrer",
          "data-contact-event": "contact_whatsapp",
          "data-push-to-start": "",
          class: "pts pts-bar",
        });
        expect(pushToStart?.text, `${locale} ${status}`).toBe(CATALOGS[locale].contact.cta);
        expect(more, `${locale} ${status}`).toStrictEqual([]);
      }
    }
  });

  it("holds Push to Start alone where it calls, as the dealer gives no WhatsApp number (FR-25.6)", () => {
    const controls = controlsIn(endOf(render(publicCar(), "en", { settings: { whatsappE164: null } })));
    expect(controls).toMatchObject([
      { tag: "a", attributes: { href: `tel:${TEST_PHONE}`, "data-push-to-start": "" }, text: "Call" },
    ]);
  });

  it("holds Push to Start alone where it leads to the Visit page, as the dealer gives no number at all (FR-25.6)", () => {
    const settings = { whatsappE164: null, phoneE164: null };
    const [visit, ...more] = controlsIn(endOf(render(publicCar(), "ar", { settings })));
    expect(visit).toStrictEqual({
      tag: "a",
      attributes: { "data-push-to-start": "", class: "pts pts-bar", href: "/ar/visit" },
      text: CATALOGS.ar.visit.title,
    });
    expect(more).toStrictEqual([]);
  });

  it("holds buttons that open the previews in a demo, with no number in the bar (BR-14)", () => {
    const html = render(publicCar(), "en", { demo: true });
    expect(controlsIn(endOf(html)).map(({ tag, attributes }) => ({ tag, attributes }))).toStrictEqual([
      {
        tag: "button",
        attributes: {
          type: "button",
          "data-contact-open": "call",
          "data-contact-event": "contact_call",
          "aria-haspopup": "dialog",
          "aria-expanded": "false",
          class: "pressable bar-call",
        },
      },
      {
        tag: "button",
        attributes: {
          type: "button",
          "data-contact-open": "message",
          "data-contact-event": "contact_whatsapp",
          "data-push-to-start": "",
          "aria-haspopup": "dialog",
          "aria-expanded": "false",
          class: "pts pts-bar",
        },
      },
    ]);
    for (const number of [TEST_WHATSAPP, TEST_PHONE]) expect(html).not.toContain(number.slice(1));
  });
});
