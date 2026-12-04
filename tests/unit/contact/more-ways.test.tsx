import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { whatsappHref } from "@/features/contact/domain/links";
import type { SiteContactWords } from "@/features/contact/ui/contact-store";
import { MoreWays } from "@/features/contact/ui/more-ways";
import { DEMO_NUMBER } from "@/features/shell/domain/footer-contacts";
import { formatPhone } from "@/lib/format/phone";
import type { AppLocale } from "@/lib/i18n/locales";
import { type ContactChanges, sheetFor, TEST_PHONE, TEST_WHATSAPP } from "../../support/car-contact";
import { CATALOGS } from "../../support/catalogs";
import { controlsIn } from "../../support/markup";

// FR-25.3's More ways: Call with its number, and Copy beside it on a desktop; Request a viewing,
// with whether the showroom is open now; and the four quick questions, each opening WhatsApp with
// its message, or in a demo, which holds no number, the preview in their place (BR-14)

/** Saturday 5 December 2026, 10:00 in Amman, while the showroom is open */
const AT = new Date("2026-12-05T07:00:00Z");

const siteWords = (locale: AppLocale): SiteContactWords => ({
  call: CATALOGS[locale].contact.call,
  callPreview: CATALOGS[locale].demo.callPreview,
  demoTag: CATALOGS[locale].demo.tag,
  close: CATALOGS[locale].common.close,
  back: CATALOGS[locale].common.back,
  number: DEMO_NUMBER,
});

function render(locale: AppLocale = "en", changes: ContactChanges = {}, desktop = false) {
  const sheet = sheetFor(undefined, locale, changes);
  const ignore = () => undefined;
  return renderToStaticMarkup(
    <MoreWays sheet={sheet} words={siteWords(locale)} at={AT} desktop={desktop} onShow={ignore} onLeave={ignore} />,
  );
}

/** Its rows, by their keys, which Back returns the focus to */
const rowsOf = (html: string) => controlsIn(html).filter(({ attributes }) => "data-contact-row" in attributes);

describe("More ways", () => {
  it.each(["ar", "en"] as const)(
    "lists Call, Request a viewing and the four questions, in that order, in %s",
    (locale) => {
      const words = CATALOGS[locale];
      expect(
        rowsOf(render(locale)).map(({ attributes, text }) => [attributes["data-contact-row"], text]),
      ).toStrictEqual([
        ["call", `${words.contact.call}${formatPhone(TEST_PHONE)}`],
        ["viewing", `${words.contact.viewing.label}${words.visit.openNow}`],
        ["question:inspection", words.contact.q.inspection],
        ["question:negotiable", words.contact.q.negotiable],
        ["question:customs", words.contact.q.customs],
        ["question:location", words.contact.q.location],
      ]);
    },
  );

  it("calls from Call, and opens WhatsApp with each question's message (BR-13)", () => {
    const { questions } = sheetFor();
    const rows = rowsOf(render());
    expect(rows[0]).toMatchObject({ tag: "a", attributes: { href: `tel:${TEST_PHONE}`, rel: "noreferrer" } });
    expect(rows[1]).toMatchObject({ tag: "button", attributes: { type: "button" } });
    expect(rows.slice(2).map(({ tag, attributes }) => [tag, attributes.href])).toStrictEqual(
      questions.map(({ message }) => ["a", whatsappHref(TEST_WHATSAPP, message)]),
    );
  });

  it("offers Copy beside Call's number on a desktop only", () => {
    const copies = (desktop: boolean) =>
      controlsIn(render("en", {}, desktop)).filter(({ text }) => text === CATALOGS.en.common.copy);
    expect(copies(true)).toHaveLength(1);
    expect(copies(false)).toHaveLength(0);
  });

  it("shows the previews in a demo's buttons, Call's with the masked number (BR-14, Q-12)", () => {
    const html = render("en", { demo: true }, true);
    const rows = rowsOf(html);
    expect(rows.map(({ tag }) => tag)).toStrictEqual(Array(6).fill("button"));
    expect(rows[0]?.text).toBe(`${CATALOGS.en.contact.call}${DEMO_NUMBER}`);
    // No number to copy
    expect(controlsIn(html).filter(({ text }) => text === CATALOGS.en.common.copy)).toHaveLength(0);
    for (const number of [TEST_WHATSAPP, TEST_PHONE]) expect(html).not.toContain(number.slice(4));
  });

  it("offers no Call where the dealer gives no phone", () => {
    const rows = rowsOf(render("en", { settings: { phoneE164: null } }));
    expect(rows.map(({ attributes }) => attributes["data-contact-row"])).not.toContain("call");
  });
});
