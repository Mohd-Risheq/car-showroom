import { createTranslator } from "next-intl";
import { getTranslations } from "next-intl/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_NUMBER } from "@/features/shell/domain/footer-contacts";
import { SiteFooter } from "@/features/shell/ui/site-footer";
import type { PublicSettingsDTO } from "@/lib/db/public-dto";
import { formatPhone } from "@/lib/format/phone";
import { weekdayName } from "@/lib/hours/summary";
import { INTL_LOCALE } from "@/lib/i18n/intl-locale";
import type { AppLocale } from "@/lib/i18n/locales";
import { TEST_PHONE, TEST_WEEK, TEST_WHATSAPP } from "../../support/car-contact";
import { CATALOGS, formatted } from "../../support/catalogs";
import { controlsIn, element, partOf, textOf } from "../../support/markup";

// The public footer's Visit and Contact columns (site-footer.tsx, DESIGN §7.1.1): the week's hours
// under the address, and the contacts, which in demo mode are the masked number that opens the
// Call preview (BR-14), and otherwise links out. None counts an event, as they are for no car.

vi.mock("next-intl/server", () => ({ getTranslations: vi.fn() }));
vi.mock("@/features/shell/server/year", () => ({ currentYear: vi.fn(() => Promise.resolve("2026")) }));

const SETTINGS = {
  brandName: { ar: "مفتاح", en: "Muftah" },
  address: { ar: "عبدون، عمّان", en: "Abdoun, Amman" },
  social: {},
  whatsappE164: TEST_WHATSAPP,
  phoneE164: TEST_PHONE,
  hours: TEST_WEEK,
  ramadan: null,
  closures: [],
} as unknown as PublicSettingsDTO;

/** The footer in the language, getTranslations reading its catalog */
async function render(demo: boolean, locale: AppLocale = "en") {
  const messages: Record<string, unknown> = CATALOGS[locale];
  const translations = (namespace: string) =>
    Promise.resolve(createTranslator({ locale: INTL_LOCALE[locale], messages, namespace }));
  // getTranslations' overloads type each namespace's translator, which a plain function can't match
  vi.mocked(getTranslations).mockImplementation(translations as unknown as typeof getTranslations);
  return renderToStaticMarkup(await SiteFooter({ locale, settings: SETTINGS, demo }));
}

/** A column of the footer, by its place */
const column = (html: string, place: number) =>
  partOf(html, /<div class="mx-auto grid[^"]*">([\s\S]*?)<\/footer>/, "columns").split(/<div><h2 /)[place] ?? "";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("the footer", () => {
  it.each(["ar", "en"] as const)(
    "holds the week's hours in its Visit column, after the address, each range from its start to its end, in %s",
    async (locale) => {
      const visit = column(await render(false, locale), 1);
      expect(visit.indexOf(SETTINGS.address[locale] ?? "")).toBeGreaterThan(-1);
      expect(visit.indexOf("data-hours")).toBeGreaterThan(visit.indexOf(SETTINGS.address[locale] ?? ""));
      expect(visit).toContain(`>${CATALOGS[locale].footer.hours}</h3>`);
      expect(visit).toContain('data-days="sat sun mon tue wed thu"');
      expect(visit).toContain(`<dd class="col-start-2">${CATALOGS[locale].visit.closedDay}</dd>`);
      const run = partOf(visit, /<div data-days="sat sun mon tue wed thu"[^>]*>([\s\S]*?)<\/div>/, "the run");
      const range = (from: string, to: string) => formatted(locale, CATALOGS[locale].format.range, { from, to });
      expect(textOf(element(run, "dt"))).toBe(range(weekdayName("sat", locale), weekdayName("thu", locale)));
      expect(textOf(element(run, "dd"))).toBe(range("09:00", "21:00"));
    },
  );

  it("opens the Call preview from the masked number in demo mode, which links nowhere (BR-14)", async () => {
    const html = await render(true);
    const contacts = controlsIn(column(html, 2));
    expect(contacts).toStrictEqual([
      {
        tag: "button",
        attributes: {
          type: "button",
          "data-contact-open": "call",
          "aria-haspopup": "dialog",
          "aria-expanded": "false",
          class: expect.any(String) as string,
        },
        text: `${DEMO_NUMBER}${CATALOGS.en.demo.tag}`,
      },
    ]);
    for (const number of [TEST_WHATSAPP, TEST_PHONE]) expect(html).not.toContain(number.slice(4));
    expect(html).not.toContain("data-contact-event");
  });

  it("links out to WhatsApp and the phone outside demo mode, with no referrer and no event", async () => {
    const html = await render(false);
    const contacts = controlsIn(column(html, 2)).map(({ tag, attributes: { href, rel }, text }) => ({
      tag,
      href,
      rel,
      text,
    }));
    expect(contacts).toStrictEqual([
      { tag: "a", href: "https://wa.me/962700000001", rel: "noreferrer", text: CATALOGS.en.contact.cta },
      { tag: "a", href: "tel:+962700000002", rel: "noreferrer", text: formatPhone(TEST_PHONE) },
    ]);
    expect(html).not.toContain("data-contact-");
  });
});
