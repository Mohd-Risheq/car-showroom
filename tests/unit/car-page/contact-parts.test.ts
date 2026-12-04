import { describe, expect, it } from "vitest";
import { carTitleIn } from "@/features/car-page/domain/title";
import { telHref, whatsappHref } from "@/features/contact/domain/links";
import { formatPhone } from "@/lib/format/phone";
import { SLOT, slotAt } from "@/lib/i18n/slot";
import { CAR_URL, contactPartsFor, TEST_PHONE, TEST_WHATSAPP } from "../../support/car-contact";
import { CATALOGS } from "../../support/catalogs";
import { translator, wordsBefore } from "../../support/page-copy";
import { publicCar } from "../../support/public-car";

// The car page's contact as its parts render it (FR-25): the controls the server renders, each a
// link, or in a demo a button that opens the preview in its place (BR-14), and the overlay's sheet,
// which goes to the browser only where Push to Start leads to WhatsApp

/** The message the car's question asks, in the language */
const questionOf = (locale: "ar" | "en", question: string) =>
  contactPartsFor(publicCar(), locale).sheet?.questions.find((asked) => asked.question === question);

describe("the car page's contact controls", () => {
  it.each(["ar", "en"] as const)(
    "lead with WhatsApp, beside Call, More ways and FR-13.6's question in %s",
    (locale) => {
      const { controls, sheet } = contactPartsFor(publicCar(), locale);
      const message = sheet?.message ?? "";
      expect(controls).toStrictEqual({
        lead: {
          kind: "whatsapp",
          action: {
            kind: "contact",
            href: whatsappHref(TEST_WHATSAPP, message),
            view: "message",
            event: "contact_whatsapp",
          },
          label: CATALOGS[locale].contact.cta,
        },
        call: {
          action: { kind: "contact", href: telHref(TEST_PHONE), view: "call", event: "contact_call" },
          label: CATALOGS[locale].contact.call,
        },
        more: CATALOGS[locale].contact.more,
        inspection: {
          action: {
            kind: "contact",
            href: whatsappHref(TEST_WHATSAPP, questionOf(locale, "inspection")?.message ?? ""),
            view: "question:inspection",
            event: "contact_whatsapp",
          },
          label: CATALOGS[locale].contact.q.inspection,
        },
      });
    },
  );

  it("send a reserved car's waiting-list message from Push to Start (FR-09.8)", () => {
    const { controls, sheet } = contactPartsFor(publicCar({ status: "reserved" }));
    expect(sheet?.message.startsWith(wordsBefore(CATALOGS.en.contact.waitlist.template))).toBe(true);
    expect(controls.lead?.action).toMatchObject({ href: whatsappHref(TEST_WHATSAPP, sheet?.message ?? "") });
  });

  it("are buttons that open the previews in a demo, with no number in them or in the sheet (BR-14)", () => {
    const { controls, sheet } = contactPartsFor(publicCar(), "en", { demo: true });
    for (const action of [controls.lead?.action, controls.call?.action, controls.inspection?.action]) {
      expect(action).toMatchObject({ kind: "contact", href: null });
    }
    // The sheet tells a demo by its numbers alone, as the browser reads it
    expect(sheet).toMatchObject({ whatsapp: null, call: null });
    expect(sheet).not.toHaveProperty("demo");
    const shipped = JSON.stringify({ controls, sheet });
    for (const number of [TEST_WHATSAPP, TEST_PHONE]) expect(shipped).not.toContain(number.slice(4));
  });

  it("call from Push to Start, with no second Call, More ways or question, where there is no WhatsApp (FR-25.6)", () => {
    const { controls, sheet } = contactPartsFor(publicCar(), "ar", { settings: { whatsappE164: null } });
    expect(controls).toStrictEqual({
      lead: {
        kind: "call",
        action: { kind: "contact", href: telHref(TEST_PHONE), view: "call", event: "contact_call" },
        label: CATALOGS.ar.contact.call,
      },
      call: null,
      more: null,
      inspection: null,
    });
    expect(sheet).toBeNull();
  });

  it("lead to the Visit page, which counts nothing, where the dealer gives no number (FR-25.6)", () => {
    const settings = { whatsappE164: null, phoneE164: null };
    const { controls, sheet } = contactPartsFor(publicCar(), "ar", { settings });
    expect(controls).toStrictEqual({
      lead: { kind: "visit", action: { kind: "visit", href: "/ar/visit" }, label: CATALOGS.ar.visit.title },
      call: null,
      more: null,
      inspection: null,
    });
    expect(sheet).toBeNull();
  });

  it("offer no Call where WhatsApp has no phone beside it", () => {
    const { controls, sheet } = contactPartsFor(publicCar(), "en", { settings: { phoneE164: null } });
    expect(controls.call).toBeNull();
    expect(controls.lead?.kind).toBe("whatsapp");
    expect(sheet).toMatchObject({ call: null, plan: { lead: "whatsapp", call: false } });
  });

  it("are none on a sold car, whose way on is to similar cars (FR-09.9)", () => {
    const { controls, sheet } = contactPartsFor(publicCar({ status: "sold" }));
    expect(controls).toStrictEqual({ lead: null, call: null, more: null, inspection: null });
    expect(sheet).toBeNull();
  });
});

describe("the overlay's sheet", () => {
  it.each(["ar", "en"] as const)("holds the car, the numbers as Call shows them, and its words in %s", (locale) => {
    const car = publicCar();
    const { sheet } = contactPartsFor(car, locale);
    const t = translator(locale);
    expect(sheet).toMatchObject({
      car: car.id,
      locale,
      plan: { lead: "whatsapp", call: true, qr: true },
      whatsapp: TEST_WHATSAPP,
      call: { href: telHref(TEST_PHONE), shown: formatPhone(TEST_PHONE) },
      heading: { title: carTitleIn(car, locale), ref: t("car.ref", { ref: SLOT }), code: car.refCode },
    });
    expect(sheet?.viewing.values).toStrictEqual({ title: carTitleIn(car, locale), ref: car.refCode, url: CAR_URL });
    expect(sheet?.questions.map(({ question }) => question)).toStrictEqual([
      "inspection",
      "negotiable",
      "customs",
      "location",
    ]);
  });

  it("takes each of its words from its own key, the browser's values at their slots", () => {
    const t = translator("en");
    expect(contactPartsFor().sheet?.words).toStrictEqual({
      more: t("contact.more"),
      viewing: t("contact.viewing.label"),
      day: t("viewing.day"),
      time: t("viewing.time"),
      send: t("viewing.send"),
      none: t("viewing.none"),
      qr: t("contact.qr"),
      previewTitle: t("demo.previewTitle"),
      contactPreview: t("demo.contactPreview"),
      copyMessage: t("demo.copyMessage"),
      copy: t("common.copy"),
      copied: t("common.copied"),
      today: t("visit.today"),
      tomorrow: t("visit.tomorrow"),
      openNow: t("visit.openNow"),
      closedOpens: t("visit.closedOpens", { day: slotAt(0), time: slotAt(1) }),
      closed: t("visit.closedDay"),
      range: t("format.range", { from: slotAt(0), to: slotAt(1) }),
    });
  });
});
