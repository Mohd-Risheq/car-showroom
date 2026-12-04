import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CarControls } from "@/features/car-page/server/contact-parts";
import { InspectionReport } from "@/features/car-page/ui/inspection-report";
import { InspectionTeaser } from "@/features/car-page/ui/inspection-teaser";
import { whatsappHref } from "@/features/contact/domain/links";
import { LANDING_ORDER } from "@/features/inspection/domain/landing";
import { PANEL_IDS, type PanelId } from "@/lib/db/enums";
import type { PublicCarDTO, PublicInspection, PublicPanel, PublicPhoto } from "@/lib/db/public-dto";
import type { AppLocale } from "@/lib/i18n/locales";
import { contactPartsFor, controlsFor, TEST_WHATSAPP } from "../../support/car-contact";
import { CATALOGS } from "../../support/catalogs";
import { LEFT_TO_RIGHT_ISOLATE, NO_BREAK_SPACE, POP_DIRECTIONAL_ISOLATE } from "../../support/marks";
import { controlsIn, element, partOf, textOf } from "../../support/markup";
import { pageCopy, translator } from "../../support/page-copy";
import { publicCar, publicInspection, publicPanel } from "../../support/public-car";
import { introOf } from "../../support/report-markup";

// FR-13's section on the car page (DESIGN §5.2, §7.2.3), as the server renders it: the label and
// BR-09's summary, the key of the states with their counts, the mechanical items, the test centre
// and the official report, then the tables, which say all the diagram does in words, and the
// advisory. A car without an inspection says it isn't published yet. The stage's teaser says the
// summary near the top of the page and links to the section.

function render(car: PublicCarDTO, locale: AppLocale = "en", controls: CarControls = controlsFor(car, locale)) {
  return renderToStaticMarkup(<InspectionReport car={car} controls={controls} {...pageCopy(locale)} />);
}

/** A car whose inspection has every panel original but the ones changed, with the other changes */
function inspected(
  changed: Partial<Record<PanelId, Partial<PublicPanel>>> = {},
  changes: Partial<PublicInspection> = {},
  car: Partial<PublicCarDTO> = {},
): PublicCarDTO {
  const panels = PANEL_IDS.map((panelId) =>
    publicPanel({ panelId, state: "original", microns: 120, band: "factory", ...changed[panelId] }),
  );
  return publicCar({ inspection: publicInspection({ panels, ...changes }), ...car });
}

const HOOD_REPAINTED = { hood: { state: "repainted", microns: 240, band: "refinish" } } as const;
const DOOR_UNKNOWN = { door_rear_left: { state: "unknown", microns: null, band: null } } as const;

/** The panels from the place in PANEL_IDS on unknown, with no reading */
const unknownFrom = (place: number) =>
  Object.fromEntries(PANEL_IDS.slice(place).map((panel) => [panel, { state: "unknown", microns: null, band: null }]));

/** A close-up of the hood in the gallery's imperfection group */
const CLOSEUP: PublicPhoto = {
  id: "closeup-hood",
  group: "imperfection",
  alt: { ar: null, en: null },
  width: 1600,
  height: 1200,
  placeholder: null,
  dominantColor: null,
  variants: { "480": "https://media.test/closeup-480.avif", "1600": "https://media.test/closeup-1600.avif" },
};

/** The chassis, engine and gearbox unknown */
const ITEMS_UNKNOWN = Object.fromEntries(
  (["chassis", "engine", "gearbox"] as const).map((item) => [item, { state: "unknown", note: { ar: null, en: null } }]),
) as PublicInspection["mechanical"];

/** A table's caption and its rows' cells, as text */
function tableOf(html: string, caption: string) {
  const table = partOf(
    html,
    new RegExp(`(<table[^>]*><caption class="sr-only">${caption}</caption>[\\s\\S]*?</table>)`),
    caption,
  );
  const rows = [...table.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(([, row = ""]) =>
    [...row.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map(([, cell = ""]) => textOf(cell)),
  );
  return { table, head: rows[0], rows: rows.slice(1) };
}

describe("the inspection report", () => {
  it("says a car's inspection isn't published yet when it has none, in a dashed box (FR-13.6)", () => {
    for (const locale of ["ar", "en"] as const) {
      const html = render(publicCar(), locale);
      expect(html, locale).toMatch(/^<div class="[^"]*\bborder-dashed\b[^"]*\bborder-line\b[^"]*">/);
      expect(html, locale).toMatch(
        new RegExp(
          '<p class="flex items-center gap-3 type-body text-muted"><svg [^>]*aria-hidden="true" class="size-icon-lg shrink-0">' +
            `[\\s\\S]*?</svg>${CATALOGS[locale].inspection.notPublished}</p>`,
        ),
      );
    }
  });

  it("asks the dealer for it with the car's question on WhatsApp, where the car's contact leads there (FR-13.6)", () => {
    for (const locale of ["ar", "en"] as const) {
      const car = publicCar();
      const asked = contactPartsFor(car, locale).sheet?.questions.find(({ question }) => question === "inspection");
      expect(controlsIn(render(car, locale)), locale).toStrictEqual([
        {
          tag: "a",
          attributes: {
            href: whatsappHref(TEST_WHATSAPP, asked?.message ?? ""),
            rel: "noreferrer",
            "data-contact-event": "contact_whatsapp",
            class: expect.stringContaining("whitespace-normal") as string,
          },
          text: CATALOGS[locale].contact.q.inspection,
        },
      ]);
    }
  });

  it("shows the question's preview in a demo, with no number on the page (BR-14)", () => {
    const html = render(publicCar(), "en", controlsFor(publicCar(), "en", { demo: true }));
    expect(controlsIn(html)).toMatchObject([
      {
        tag: "button",
        attributes: { "data-contact-open": "question:inspection", "data-contact-event": "contact_whatsapp" },
        text: CATALOGS.en.contact.q.inspection,
      },
    ]);
    expect(html).not.toContain(TEST_WHATSAPP.slice(1));
  });

  it("asks nothing where the car's contact doesn't lead to WhatsApp, or the car is sold (FR-13.6, FR-09.9)", () => {
    const noWhatsapp = controlsFor(publicCar(), "en", { settings: { whatsappE164: null } });
    expect(controlsIn(render(publicCar(), "en", noWhatsapp))).toStrictEqual([]);
    expect(controlsIn(render(publicCar({ status: "sold" })))).toStrictEqual([]);
    expect(render(publicCar({ status: "sold" }))).toContain(CATALOGS.en.inspection.notPublished);
  });

  it("opens with its label and BR-09's summary, which needs no prefix beside the label (FR-13.3, FR-13.5)", () => {
    expect(introOf(render(inspected()))).toStrictEqual({
      label: "Inspected",
      summary: "All panels in factory paint. Chassis, engine and gearbox sound.",
    });
    expect(introOf(render(inspected(HOOD_REPAINTED)))).toStrictEqual({
      label: "Inspected",
      summary: `1${NO_BREAK_SPACE}panel repainted. Chassis, engine and gearbox sound.`,
    });
    // TC-13-3: one door unknown is a partial inspection, and nothing on the page says Inspected
    const partial = render(inspected(DOOR_UNKNOWN));
    expect(introOf(partial)).toStrictEqual({
      label: "Partial inspection",
      summary: "Chassis, engine and gearbox sound.",
    });
    expect(partial).not.toContain(">Inspected<");
    expect(introOf(render(inspected(HOOD_REPAINTED), "ar"))).toStrictEqual({
      label: "مفحوصة",
      summary: `قطعة واحدة مرشوشة. الهيكل (الشاصي) والمحرك (الماتور) وناقل الحركة (الجير) بحالة سليمة.`,
    });
  });

  it("has no label and no summary while none of its items is known (FR-13.5a)", () => {
    const html = render(inspected(unknownFrom(0), { mechanical: ITEMS_UNKNOWN }));
    expect(introOf(html)).toStrictEqual({ label: undefined, summary: undefined });
    expect(html).toContain('<p class="sr-only">13 not inspected</p>');
  });

  it("has its label alone while what is known says nothing, some panels original and the rest unknown", () => {
    const html = render(inspected(unknownFrom(1), { mechanical: ITEMS_UNKNOWN }));
    expect(introOf(html)).toStrictEqual({ label: "Partial inspection", summary: undefined });
  });

  it("holds each of the summary's figures to the word after it, so no line ends on one", () => {
    const html = render(
      inspected({
        hood: { state: "repainted", microns: 260, band: "refinish" },
        roof: { state: "repainted", microns: 280, band: "refinish" },
        trunk: { state: "touch_up", microns: 200, band: "refinish" },
        door_front_left: { state: "touch_up", microns: 190, band: "refinish" },
        rear_bumper: { state: "touch_up", microns: null, band: null },
      }),
    );
    expect(introOf(html).summary).toBe(
      `2${NO_BREAK_SPACE}panels repainted, 3${NO_BREAK_SPACE}touch-ups. Chassis, engine and gearbox sound.`,
    );
  });

  it("keys the states with how many panels are in each, as inspection.counts says them to screen readers", () => {
    const changed = {
      hood: { state: "touch_up" },
      roof: { state: "repainted", microns: 240, band: "refinish" },
    } as const;
    const html = render(inspected({ ...changed, ...DOOR_UNKNOWN }));
    expect(html).toContain('<p class="sr-only">10 original · 1 touch-up · 1 repainted · 0 replaced</p>');
    expect(html).toContain('<p class="sr-only">1 not inspected</p>');
    expect(render(inspected({ ...changed, ...DOOR_UNKNOWN }), "ar")).toContain(
      '<p class="sr-only">دهان وكالة: 10 · رشة تجميلية: 1 · رش: 1 · مبدّل: 0</p>',
    );
    // Every state's row, for the eye alone, a state with no panels muted
    const key = partOf(html, /(<ul aria-hidden="true" class="type-small">[\s\S]*?<\/ul>)/, "the key");
    // At most 20 rem wide, so each count stands near its state's name (DESIGN §5.2)
    expect(html).toMatch(/<div class="max-w-80"><p class="sr-only">10 original/);
    const rows = [...key.matchAll(/<li class="([^"]*)">([\s\S]*?)<\/li>/g)].map(([, classes = "", row = ""]) => ({
      words: textOf(row),
      muted: classes.includes("text-muted"),
    }));
    expect(rows).toStrictEqual([
      { words: "Original paint10", muted: false },
      { words: "Touch-up1", muted: false },
      { words: "Repainted1", muted: false },
      { words: "Replaced0", muted: true },
      { words: "Not inspected1", muted: false },
    ]);
    // With every panel stated, no line says how many aren't
    expect(render(inspected(changed))).not.toContain("not inspected</p>");
  });

  it("names the mechanical items in chips, each read with its state, an electric car's engine its motor (FR-13.9)", () => {
    const chips = (car: PublicCarDTO, locale: AppLocale = "en") => {
      const list = partOf(
        render(car, locale),
        /(<ul aria-label="[^"]*" class="flex flex-wrap gap-2">[\s\S]*?<\/ul>)/,
        "chips",
      );
      return {
        label: /aria-label="([^"]*)"/.exec(list)?.[1],
        items: [...list.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map(([, item = ""]) => textOf(item)),
      };
    };
    expect(chips(inspected())).toStrictEqual({
      label: "Mechanical",
      items: ["Chassis: Sound", "Engine: Sound", "Gearbox: Sound"],
    });
    expect(chips(inspected({}, {}, { fuelType: "electric" })).items).toStrictEqual([
      "Chassis: Sound",
      "Electric motor: Sound",
      "Gearbox: Sound",
    ]);
    expect(chips(inspected({}, {}, { fuelType: "electric" }), "ar").items).toStrictEqual([
      "الهيكل (الشاصي): سليم",
      "المحرك الكهربائي: سليم",
      "ناقل الحركة (الجير): سليم",
    ]);
  });

  it("mutes a sound item's state, and weighs a finding's, its chip ringed in its state's colour (DESIGN §5.2)", () => {
    const html = render(
      inspected(
        {},
        {
          mechanical: {
            chassis: { state: "sound", note: { ar: null, en: null } },
            engine: { state: "notes", note: { ar: null, en: "Oil seep at the sump." } },
            gearbox: { state: "issue", note: { ar: null, en: "Slips into third." } },
          },
        },
      ),
    );
    const list = partOf(html, /(<ul aria-label="Mechanical" class="flex flex-wrap gap-2">[\s\S]*?<\/ul>)/, "chips");
    const chips = [
      ...list.matchAll(/<li class="([^"]*)" data-state="([^"]*)">[\s\S]*?<span class="([^"]*)">([^<]*)<\/span><\/li>/g),
    ].map(([, chip = "", state, word = "", text]) => ({
      ringed: chip.split(" ").includes("mech-chip"),
      state,
      text,
      word: word.split(" "),
    }));
    expect(chips).toStrictEqual([
      { ringed: true, state: "sound", text: "Sound", word: ["text-muted"] },
      { ringed: true, state: "notes", text: "Notes", word: ["font-medium"] },
      { ringed: true, state: "issue", text: "Issue", word: ["font-medium"] },
    ]);
  });

  it("sets a popover's name and state on one row, and its note with the close-up at the row's end (DESIGN §5.2)", () => {
    const html = render(
      inspected(
        { hood: { ...HOOD_REPAINTED.hood, note: { ar: null, en: "Stone chips." }, closeupPhotoId: CLOSEUP.id } },
        {},
        { photos: [CLOSEUP] },
      ),
    );
    const popover = partOf(
      html,
      /(<div id="inspection-diagram-popover-hood"[\s\S]*?)<button type="button" popoverTarget="inspection-diagram-popover-(?!hood)/,
      "the hood's popover",
    );
    // The name and the state's chip share a row that wraps, ahead of the close button
    expect(popover).toMatch(
      /<div class="flex grow flex-wrap items-center gap-x-3 gap-y-2"><h3 [^>]*>Hood<\/h3><p class="[^"]*">[\s\S]*?Repainted<\/p><\/div><button /,
    );
    // The note, with the close-up after it at the row's end
    expect(popover).toMatch(
      /<div class="flex items-start gap-4"><div class="flex min-w-0 grow flex-col gap-1"><p class="type-small text-muted">Note<\/p><p lang="en" dir="ltr">Stone chips\.<\/p><\/div><a href="https:\/\/media\.test\/closeup-1600\.avif" [^>]*data-view-photo="closeup-hood"/,
    );
  });

  it("links the official report: a PDF in a new tab and an image to the viewer, or says its file is gone (FR-13.4)", () => {
    const report = (value: PublicInspection["report"]) => render(inspected({}, { report: value }));
    const view = CATALOGS.en.inspection.viewReport;
    expect(report(null)).not.toContain(view);
    expect(report(null)).not.toContain(CATALOGS.en.inspection.reportUnavailable);
    /** The link to the report's file, whole */
    const linkIn = (html: string, src: string) => element(html.slice(html.indexOf(`<a href="${src}"`)), "a");
    const pdf = report({ src: "https://media.test/report.pdf", format: "pdf", width: null, height: null });
    expect(partOf(pdf, /(<a href="https:\/\/media.test\/report.pdf"[^>]*>)/, "the PDF's link")).toMatch(
      /^<a href="[^"]*" target="_blank" rel="noreferrer" class="[^"]*">$/,
    );
    expect(textOf(linkIn(pdf, "https://media.test/report.pdf"))).toBe(view);
    // A link that opens a new tab says so with its arrow; the viewer's needs none
    expect(linkIn(pdf, "https://media.test/report.pdf")).toContain("<svg");
    const image = report({ src: "https://media.test/report.jpg", format: "image", width: 1600, height: 2263 });
    expect(image).toMatch(
      /<a href="https:\/\/media.test\/report.jpg" target="_blank" rel="noreferrer" data-view-report=""/,
    );
    expect(linkIn(image, "https://media.test/report.jpg")).not.toContain("<svg");
    // An image whose size isn't known opens on its own, as the viewer can't fit it
    const unsized = report({ src: "https://media.test/report.jpg", format: "image", width: null, height: null });
    expect(unsized).toContain('<a href="https://media.test/report.jpg" target="_blank" rel="noreferrer" class=');
    expect(unsized).not.toContain("data-view-report");
    expect(linkIn(unsized, "https://media.test/report.jpg")).toContain("<svg");
    expect(report("unavailable")).toContain('<p class="type-small text-muted">Report unavailable</p>');
    expect(report("unavailable")).not.toContain(view);
  });

  it("names the test centre where the dealer gave one", () => {
    expect(render(inspected({}, { testCenterName: "Amman Auto Check" }))).toContain(
      '<dl class="flex flex-col gap-1"><dt class="type-small text-muted">Test centre</dt>',
    );
    // A name the dealer typed, each script's run in an isolate of its own (DESIGN §10.3)
    expect(textOf(element(render(inspected({}, { testCenterName: "Amman Auto Check" })), "dd"))).toContain(
      `${LEFT_TO_RIGHT_ISOLATE}Amman Auto Check${POP_DIRECTIONAL_ISOLATE}`,
    );
    expect(render(inspected())).not.toContain("<dl");
  });

  it("tables every panel in the landing order, its state, reading and band, and note (FR-13.2, TC-13-5)", () => {
    const html = render(
      inspected({
        ...HOOD_REPAINTED,
        roof: { state: "unknown", microns: 140, band: "factory" },
        ...DOOR_UNKNOWN,
        trunk: { note: { ar: null, en: "Small dent by the lock." } },
      }),
    );
    const { table, head, rows } = tableOf(html, "Body panels");
    expect(table).toContain(
      'class="w-full border-separate border-spacing-0 min-w-[calc(var(--container-table)-(--spacing(6)))]"',
    );
    expect(head).toStrictEqual(["Panel", "State", "Paint thickness", "Note"]);
    // It fills its column from 1440 px, and its frame fades at its end as it scrolls (DESIGN §7.2.3)
    expect(
      partOf(html, /<div class="([^"]*)"><div role="region" aria-label="Body panels"/, "its frame").split(" "),
    ).toEqual(expect.arrayContaining(["xl:w-auto", "xl:max-w-none"]));
    expect(html).toMatch(
      /aria-label="Body panels" tabindex="0"[^>]*>[\s\S]*?<\/table><\/div><span aria-hidden="true" class="scroll-fade /,
    );
    const names = CATALOGS.en.enum.panel_id;
    expect(rows.map(([name]) => name)).toStrictEqual(LANDING_ORDER.map((panel) => names[panel]));
    const row = (panel: PanelId) => rows[LANDING_ORDER.indexOf(panel as (typeof LANDING_ORDER)[number])];
    expect(row("hood")).toStrictEqual(["Hood", "Repainted", `240${NO_BREAK_SPACE}µmAbove factory range`, ""]);
    // A reading with no state is Not declared; a panel with neither is Not inspected (FR-13)
    expect(row("roof")).toStrictEqual(["Roof", "Not declared", `140${NO_BREAK_SPACE}µmWithin factory range`, ""]);
    expect(row("door_rear_left")).toStrictEqual(["Rear left door", "Not inspected", "", ""]);
    expect(row("trunk")?.[3]).toBe("Small dent by the lock.");
    // A band whole on one line, beside its figures where the column has room, under them where not
    expect(table).toContain('<span class="flex flex-wrap items-baseline gap-x-3">');
    expect(table).toContain('<span class="whitespace-nowrap font-medium">Above factory range</span>');
    expect(table).toContain('<span class="whitespace-nowrap text-muted">Within factory range</span>');
  });

  it("gives the panel table a photo column where a panel has a close-up in the gallery", () => {
    const html = render(
      inspected({ hood: { ...HOOD_REPAINTED.hood, closeupPhotoId: CLOSEUP.id } }, {}, { photos: [CLOSEUP] }),
    );
    const { head, table } = tableOf(html, "Body panels");
    expect(head).toStrictEqual(["Panel", "State", "Paint thickness", "Note", "Photo"]);
    // The link opens the close-up's largest file, which the island opens in the viewer instead
    expect(table).toContain(
      '<a href="https://media.test/closeup-1600.avif" target="_blank" rel="noreferrer" data-view-photo="closeup-hood"',
    );
  });

  it("tables the mechanical items, narrower, each its state and note, filling its column from 1440 px", () => {
    const html = render(
      inspected(
        {},
        {
          mechanical: {
            chassis: { state: "sound", note: { ar: null, en: null } },
            engine: { state: "notes", note: { ar: "تسريب زيت بسيط.", en: null } },
            gearbox: { state: "issue", note: { ar: null, en: "Slips into third." } },
          },
        },
      ),
    );
    const { table, head, rows } = tableOf(html, "Mechanical");
    expect(table).toContain(
      'class="w-full border-separate border-spacing-0 min-w-[calc(var(--container-table-narrow)-(--spacing(6)))]"',
    );
    // Its frame fades at its end as it scrolls, each item's name is on one line from 768 px, and
    // from 1440 px it fills its column beside the panels' table (DESIGN §7.2.3)
    expect(html).toMatch(
      /aria-label="Mechanical" tabindex="0"[^>]*>[\s\S]*?<\/table><\/div><span aria-hidden="true" class="scroll-fade /,
    );
    expect(
      partOf(html, /<div class="([^"]*)"><div role="region" aria-label="Mechanical"/, "its frame").split(" "),
    ).toEqual(expect.arrayContaining(["xl:w-auto", "xl:max-w-none"]));
    expect(partOf(table, /<th scope="row" class="([^"]*)">Chassis</, "a row's heading").split(" ")).toContain(
      "md:whitespace-nowrap",
    );
    expect(head).toStrictEqual(["Item", "State", "Note"]);
    expect(rows).toStrictEqual([
      ["Chassis", "Sound", ""],
      ["Engine", "Notes", "تسريب زيت بسيط."],
      ["Gearbox", "Issue", "Slips into third."],
    ]);
    // A note in the other language keeps its own (BR-28)
    expect(table).toContain('<span lang="ar" dir="rtl">تسريب زيت بسيط.</span>');
  });

  it("advises buyers to have the car inspected for themselves (FR-13.7)", () => {
    for (const locale of ["ar", "en"] as const) {
      expect(render(inspected(), locale), locale).toContain(CATALOGS[locale].inspection.advisory);
    }
  });
});

describe("the inspection teaser", () => {
  const teaser = (car: PublicCarDTO, locale: AppLocale = "en") =>
    renderToStaticMarkup(<InspectionTeaser car={car} t={translator(locale)} />);

  it("says the summary, a partial inspection's with its prefix, and links to the report (FR-09.6)", () => {
    const html = teaser(inspected(HOOD_REPAINTED));
    expect(html).toContain(
      `<p class="type-body">1${NO_BREAK_SPACE}panel repainted. Chassis, engine and gearbox sound.</p>`,
    );
    expect(partOf(html, /<a href="([^"]*)"/, "the link")).toBe("#inspection");
    expect(textOf(element(html, "a"))).toBe("See the inspection");
    expect(teaser(inspected(DOOR_UNKNOWN))).toContain(
      '<p class="type-body">Partial inspection: Chassis, engine and gearbox sound.</p>',
    );
  });

  it("is left out for a car without an inspection, or whose inspection has no summary (DESIGN §10.3)", () => {
    expect(teaser(publicCar())).toBe("");
    expect(teaser(inspected(unknownFrom(0), { mechanical: ITEMS_UNKNOWN }))).toBe("");
    // Never the prefix alone: some panels original and nothing else known says nothing yet
    expect(teaser(inspected(unknownFrom(1), { mechanical: ITEMS_UNKNOWN }))).toBe("");
  });
});
