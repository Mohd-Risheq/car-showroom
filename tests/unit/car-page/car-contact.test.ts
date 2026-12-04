import { describe, expect, it } from "vitest";
import { type CarContact, type ContactSettings, carContact } from "@/features/car-page/server/car-contact";
import { composeMessage } from "@/features/contact/domain/message";
import type { PublicCarDTO } from "@/lib/db/public-dto";
import { NO_BREAK_SPACE } from "@/lib/format/units";
import { isolateScripts } from "@/lib/i18n/bidi";
import type { AppLocale } from "@/lib/i18n/locales";
import { CAR_URL, TEST_PHONE, TEST_SETTINGS, TEST_WEEK, TEST_WHATSAPP } from "../../support/car-contact";
import { pageCopy } from "../../support/page-copy";
import { publicCar } from "../../support/public-car";

// The car page's contact (FR-25), built on the server: the controls the page shows, the numbers they
// dial, none on a demo's page (BR-14), and the messages they send in the page's language (BR-13),
// the viewing request's finished in the browser with the visitor's slot (FR-25.4)

const RAMADAN = { start: "2027-02-08", end: "2027-03-09", hours: { ...TEST_WEEK, sat: "closed" } } as const;

type Changes = { car?: Partial<PublicCarDTO>; settings?: Partial<ContactSettings>; demo?: boolean };

/** The contact of the sample car's page in the language, with the changes */
function contactIn(locale: AppLocale, { car, settings, demo = false }: Changes = {}): CarContact {
  const { names, t } = pageCopy(locale);
  return carContact({ car: publicCar(car), url: CAR_URL, settings: { ...TEST_SETTINGS, ...settings }, demo, names, t });
}

/** The sample car's values in its messages, in the language */
const listing = (locale: AppLocale) => ({
  title:
    locale === "ar"
      ? `2019 تويوتا لاند كروزر ${isolateScripts("GXR")}`
      : `2019 Toyota Land Cruiser ${isolateScripts("GXR")}`,
  price: locale === "ar" ? `48,500${NO_BREAK_SPACE}د.أ` : `48,500${NO_BREAK_SPACE}JOD`,
  ref: "MU-3HK8",
  url: CAR_URL,
});

describe("the car page's contact", () => {
  it.each(["ar", "en"] as const)(
    "writes Push to Start's message with the car's title, price, reference and address in %s",
    (locale) => {
      const { t } = pageCopy(locale);
      const { message } = contactIn(locale);
      expect(message).toBe(t("contact.whatsapp.template", listing(locale)));
      for (const part of ["2019", "48,500", "MU-3HK8", CAR_URL]) expect(message).toContain(part);
    },
  );

  it("asks to join the waiting list for a reserved car (FR-09.8)", () => {
    const { t } = pageCopy("ar");
    expect(contactIn("ar", { car: { status: "reserved" } }).message).toBe(
      t("contact.waitlist.template", listing("ar")),
    );
  });

  it("asks each quick question in FR-25's order, in the page's language", () => {
    const { t } = pageCopy("en");
    const asked = contactIn("en").questions;
    expect(asked.map(({ question }) => question)).toStrictEqual(["inspection", "negotiable", "customs", "location"]);
    for (const { question, words, message } of asked) {
      expect(words).toBe(t(`contact.q.${question}`));
      expect(message).toBe(t("contact.whatsapp.question", { ...listing("en"), question: words }));
    }
  });

  it("frames the viewing request with the values it knows, and the hours its slots keep to (FR-25.4)", () => {
    const { t } = pageCopy("ar");
    const { viewing } = contactIn("ar");
    const slot = "السبت 24 تشرين الأول، 17:00";
    expect(composeMessage(viewing.frame, { ...viewing.values, slot })).toBe(
      t("contact.viewing.template", { ...listing("ar"), slot }),
    );
    expect(viewing.opening).toStrictEqual({ hours: TEST_WEEK, ramadan: null, closures: [{ date: "2026-12-25" }] });
    expect(contactIn("ar", { settings: { ramadan: RAMADAN } }).viewing.opening.ramadan).toStrictEqual(RAMADAN);
  });

  it("holds the numbers the links dial, and none on a demo's page (BR-14)", () => {
    expect(contactIn("en").numbers).toStrictEqual({ whatsapp: TEST_WHATSAPP, phone: TEST_PHONE });
    const demo = JSON.stringify(contactIn("en", { demo: true }));
    expect(JSON.parse(demo)).toMatchObject({ numbers: null });
    for (const number of [TEST_WHATSAPP, TEST_PHONE, TEST_WHATSAPP.slice(1), TEST_PHONE.slice(1)])
      expect(demo).not.toContain(number);
  });

  it("plans the controls from the car's status and the numbers the settings hold (FR-25.6, FR-09.9)", () => {
    expect(contactIn("en").plan).toStrictEqual({ lead: "whatsapp", call: true, qr: true });
    expect(contactIn("en", { car: { status: "sold" } }).plan).toStrictEqual({ lead: null, call: false, qr: false });
    expect(contactIn("en", { settings: { whatsappE164: null } }).plan).toStrictEqual({
      lead: "call",
      call: false,
      qr: false,
    });
    expect(contactIn("en", { settings: { phoneE164: null } }).plan).toStrictEqual({
      lead: "whatsapp",
      call: false,
      qr: true,
    });
    expect(contactIn("en", { settings: { whatsappE164: null, phoneE164: null } }).plan).toStrictEqual({
      lead: "visit",
      call: false,
      qr: false,
    });
    expect(contactIn("en", { demo: true }).plan).toStrictEqual({ lead: "whatsapp", call: true, qr: false });
  });
});
