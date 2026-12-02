import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { EvidenceSource } from "@/features/car-page/domain/evidence";
import { EvidenceStrip } from "@/features/car-page/ui/evidence-strip";
import type { AppLocale } from "@/lib/i18n/locales";
import { FIRST_STRONG_ISOLATE, POP_DIRECTIONAL_ISOLATE } from "../../support/marks";
import { translator } from "../../support/page-copy";

// FR-09.13's evidence strip under the facts (DESIGN §7.2.3): a list labelled evidence.title of
// outline chips, each an icon and the evidence the car has, linking to where it shows. The
// inspection's chip leads, counting its known items and linking to its section, or, for a car
// without an inspection, evidence.none says so in plain text (FR-09.13b). The close-ups' chip
// counts the photos of the panels that aren't original and opens the gallery's imperfection group
// (FR-09.13a); a car with none has no such chip (FR-09.13c, D-046).

function render(car: EvidenceSource, locale: AppLocale = "en") {
  return renderToStaticMarkup(<EvidenceStrip car={car} locale={locale} t={translator(locale)} />);
}

/** A car with as many close-ups of touched-up panels, each in its imperfection group */
function withCloseups(count: number, filled: number | null = 16): EvidenceSource {
  const photos = Array.from({ length: count }, (_, place) => ({ id: `p${place}`, group: "imperfection" as const }));
  const panels = photos.map(({ id }) => ({ state: "touch_up" as const, closeupPhotoId: id }));
  return { photos, inspection: filled === null ? null : { filled, panels } };
}

/** A number as a message's placeholder takes it, in its isolate */
const isolated = (number: string) => `${FIRST_STRONG_ISOLATE}${number}${POP_DIRECTIONAL_ISOLATE}`;

/** Markup's text as the page shows it, where React writes an apostrophe as its reference */
const textOf = (markup = "") => markup.replaceAll("&#x27;", "'");

/** The strip's list: its label, and each item's link, words, and whether its icon is hidden */
function stripOf(html: string) {
  const list = /^<ul aria-label="([^"]*)"[^>]*>([\s\S]*)<\/ul>$/.exec(html);
  if (list === null) throw new Error(`No strip in ${html}`);
  const items = [...(list[2] ?? "").matchAll(/<li( class="[^"]*")?>([\s\S]*?)<\/li>/g)];
  return {
    label: textOf(list[1]),
    items: items.map(([, own = "", inner = ""]) => {
      const link = /^<a href="([^"]*)"[^>]*>(<svg [^>]*>[\s\S]*?<\/svg>)([^<]*)<\/a>$/.exec(inner);
      if (link !== null) {
        const [, href, icon = "", words] = link;
        return { href, words: textOf(words), iconHidden: icon.includes('aria-hidden="true"') };
      }
      const plain = /^(<svg [^>]*>[\s\S]*?<\/svg>)([^<]*)$/.exec(inner);
      if (plain === null) throw new Error(`An item neither a link nor plain text: ${inner}`);
      const [, icon = "", words] = plain;
      return { words: textOf(words), iconHidden: icon.includes('aria-hidden="true"'), classes: own };
    }),
  };
}

describe("the evidence strip", () => {
  it("leads with the inspection's chip, which counts its known items and links to its section (FR-09.13)", () => {
    expect(stripOf(render(withCloseups(0))).items).toStrictEqual([
      { href: "#inspection", words: `Inspection: ${isolated("16")} of 16 checked`, iconHidden: true },
    ]);
    expect(stripOf(render(withCloseups(0, 13))).items[0]?.words).toBe(`Inspection: ${isolated("13")} of 16 checked`);
    expect(stripOf(render(withCloseups(0, 13), "ar")).items[0]?.words).toBe(
      `الفحص: تم فحص ${isolated("13")} من 16 بندًا`,
    );
  });

  it("counts an inspection with none of its items known, which its section still shows (D-051)", () => {
    expect(stripOf(render(withCloseups(0, 0))).items[0]).toStrictEqual({
      href: "#inspection",
      words: `Inspection: ${isolated("0")} of 16 checked`,
      iconHidden: true,
    });
  });

  it("says a car without an inspection has none documented, in plain text in --muted (FR-09.13b)", () => {
    const [item] = stripOf(render(withCloseups(0, null))).items;
    expect(item).toMatchObject({ words: "Inspection: not documented", iconHidden: true });
    expect(item && "href" in item).toBe(false);
    expect(item && "classes" in item ? item.classes : "").toMatch(/\bborder-dashed\b[\s\S]*\btext-muted\b/);
    expect(stripOf(render(withCloseups(0, null), "ar")).items[0]?.words).toBe("الفحص: لا يوجد توثيق");
  });

  it("lists the close-ups' chip after the inspection's, which opens the gallery's imperfection group (FR-09.13a)", () => {
    const strip = stripOf(render(withCloseups(1)));
    expect(strip.label).toBe("What's documented");
    expect(strip.items[1]).toStrictEqual({
      href: "#photos-imperfection",
      words: "1 close-up of a flaw",
      iconHidden: true,
    });
    expect(stripOf(render(withCloseups(2))).items[1]?.words).toBe("2 close-ups of flaws");
  });

  it("counts the close-ups in Arabic, in each of its plural forms", () => {
    const words = (count: number) => stripOf(render(withCloseups(count), "ar")).items[1]?.words;
    expect(stripOf(render(withCloseups(1), "ar")).label).toBe("ما تم توثيقه");
    expect(words(1)).toBe("صورة مقرّبة لعيب ظاهر");
    expect(words(2)).toBe("صورتان مقرّبتان لعيوب ظاهرة");
    expect(words(3)).toBe("3 صور مقرّبة لعيوب ظاهرة");
    expect(words(11)).toBe("11 صورة مقرّبة لعيوب ظاهرة");
  });

  it("leaves the close-ups' chip out for a car without a close-up, and keeps the strip (FR-09.13c)", () => {
    expect(stripOf(render(withCloseups(0))).items).toHaveLength(1);
    const elsewhere = { photos: [{ id: "p1", group: "exterior" as const }], inspection: null };
    expect(stripOf(render(elsewhere)).items).toHaveLength(1);
  });
});
