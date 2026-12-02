import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InspectionDiagram, popoverId } from "@/features/car-page/ui/inspection-diagram";
import { panelWords } from "@/features/car-page/ui/inspection-panels";
import { LANDING_ORDER } from "@/features/inspection/domain/landing";
import { PANEL_IDS, type PanelId } from "@/lib/db/enums";
import type { PublicInspection, PublicPanel } from "@/lib/db/public-dto";
import type { AppLocale } from "@/lib/i18n/locales";
import { CATALOGS } from "../../support/catalogs";
import { NO_BREAK_SPACE } from "../../support/marks";
import { partOf, textOf } from "../../support/markup";
import { pageCopy } from "../../support/page-copy";
import { publicInspection, publicPanel } from "../../support/public-car";

// FR-13's diagram as the server renders it (DESIGN §5.2, §8.6): the drawing for the eye, and over
// it the 13 panels as buttons in a group named inspection.diagram, in the landing order, each named
// with its state and reading (inspection.panelLabel) and opening its popover with no script. The
// drawing turns in Arabic, never mirrored, and its side labels follow the side whose panels run
// along each long edge (FR-13.10).

const ID = "diagram";

function render(changed: Partial<Record<PanelId, Partial<PublicPanel>>> = {}, locale: AppLocale = "en") {
  const panels = PANEL_IDS.map((panelId) =>
    publicPanel({ panelId, state: "original", microns: 120, band: "factory", ...changed[panelId] }),
  );
  const inspection: PublicInspection = publicInspection({ panels });
  const copy = pageCopy(locale);
  return renderToStaticMarkup(
    <InspectionDiagram
      id={ID}
      bodyType="sedan"
      inspection={inspection}
      words={panelWords(inspection, [], locale, copy.t)}
      sprite="states"
      {...copy}
    />,
  );
}

const TC_13_2 = { hood: { state: "repainted", microns: 240, band: "refinish" } } as const;

/** The panels' buttons in the page's order: the panel, its state, its name and the popover it opens */
const buttonsOf = (html: string) =>
  [
    ...html.matchAll(
      /<button type="button" popoverTarget="([^"]*)" aria-haspopup="dialog" aria-label="([^"]*)" data-panel="([^"]*)" data-state="([^"]*)"/gi,
    ),
  ].map(([, popover, label, panel, state]) => ({ panel, state, label, popover }));

/** Where a ruler's band stretch starts and how far it runs, in percent of the ruler, to 0.01 */
const stretchIn = (html: string) =>
  [...partOf(html, /<span class="[^"]*bg-line[^"]*" style="([^"]*)"/, "the stretch").matchAll(/:([\d.]+)%/g)].map(
    ([, share]) => Math.round(Number(share) * 100) / 100,
  );

/** A panel's popover's markup */
const popoverOf = (html: string, panel: PanelId) =>
  partOf(
    html,
    new RegExp(
      `(<div id="${popoverId(ID, panel)}"[\\s\\S]*?)(?=<button type="button" popoverTarget="(?!${popoverId(ID, panel)})|$)`,
      "i",
    ),
    panel,
  );

describe("the inspection diagram", () => {
  it("makes its 13 panels buttons in the landing order, in a group named inspection.diagram (DESIGN §8.6)", () => {
    const html = render();
    expect(partOf(html, /<div role="group" aria-label="([^"]*)" class="diagram-panels">/, "the group")).toBe(
      CATALOGS.en.inspection.diagram,
    );
    expect(buttonsOf(html).map(({ panel }) => panel)).toStrictEqual([...LANDING_ORDER]);
    for (const { panel, popover } of buttonsOf(html)) expect(popover).toBe(popoverId(ID, panel as PanelId));
  });

  it("names each panel with its state and its reading (TC-13-2, inspection.panelLabel)", () => {
    const labels = (html: string) => Object.fromEntries(buttonsOf(html).map(({ panel, label }) => [panel, label]));
    const changed = {
      ...TC_13_2,
      roof: { state: "unknown", microns: 140, band: "factory" },
      door_rear_left: { state: "unknown", microns: null, band: null },
      front_bumper: { microns: null, band: null },
    } as const;
    expect(labels(render(changed))).toMatchObject({
      hood: `Hood: Repainted, 240${NO_BREAK_SPACE}microns`,
      roof: `Roof: Not declared, 140${NO_BREAK_SPACE}microns`,
      door_rear_left: "Rear left door: Not inspected",
      front_bumper: "Front bumper: Original paint",
    });
    expect(labels(render(changed, "ar"))).toMatchObject({ hood: `الكبوت: رش، 240${NO_BREAK_SPACE}ميكرون` });
    expect(buttonsOf(render(changed)).find(({ panel }) => panel === "hood")?.state).toBe("repainted");
  });

  it("opens a popover from each panel that says its state, its reading and band, and the ruler (FR-13.8)", () => {
    const popover = popoverOf(render(TC_13_2), "hood");
    expect(popover).toMatch(
      new RegExp(
        `^<div id="${popoverId(ID, "hood")}" popover="auto" role="dialog" aria-labelledby="${popoverId(ID, "hood")}-title"`,
      ),
    );
    expect(partOf(popover, /<h3 id="[^"]*-title"[^>]*>([^<]*)<\/h3>/, "the title")).toBe("Hood");
    const text = textOf(popover);
    expect(text).toContain("Repainted");
    expect(text).toContain(`Paint thickness240${NO_BREAK_SPACE}µmAbove factory range`);
    // The ruler is for the eye: the reading is in words above it
    const ruler = partOf(
      popover,
      /(<div aria-hidden="true" class="relative mt-2 h-12\.5">[\s\S]*?<\/div>)/,
      "the ruler",
    );
    // Its figures in the small step, each in an isolate of its own, as the page's figures are
    const ticks = [...ruler.matchAll(/<span class="([^"]*)"><bdi dir="ltr" class="figures">([^<]*)<\/bdi><\/span>/g)];
    expect(ticks.map(([, classes = "", figure]) => [classes.split(" ").includes("type-small"), figure])).toStrictEqual([
      [true, "180"],
      [true, "300"],
    ]);
    // Its band's stretch runs where the band does, on a ruler to 450 µm: the refinish band's from
    // 180 to 300, the factory band's from the rule's start and the filler band's to its end
    expect(stretchIn(ruler)).toStrictEqual([40, 26.67]);
    expect(stretchIn(popoverOf(render(TC_13_2), "roof"))).toStrictEqual([0, 40]);
    const filler = popoverOf(render({ roof: { state: "replaced", microns: 400, band: "filler" } }), "roof");
    expect(stretchIn(filler)).toStrictEqual([66.67, 33.33]);
    // Its stretch and its mark keep an edge where forced colours drop their fills (DESIGN §4.5)
    expect(ruler.match(/\bsurface-edge\b/g)).toHaveLength(2);
    expect(popoverOf(render(), "hood")).not.toContain("Above factory range");
  });

  it("turns the drawing in Arabic and never mirrors it, its side labels each on its side's edge (FR-13.10)", () => {
    const sides = (html: string) => [
      partOf(html, /<div class="[^"]*\bpb-2\b[^"]*"><p>([^<]*)<\/p>/, "the upper side label"),
      partOf(html, /<p class="pt-2 type-small text-muted">([^<]*)<\/p>/, "the lower side label"),
    ];
    const { side: en } = CATALOGS.en.inspection;
    const { side: ar } = CATALOGS.ar.inspection;
    expect(sides(render())).toStrictEqual([en.right, en.left]);
    expect(sides(render({}, "ar"))).toStrictEqual([ar.left, ar.right]);
    const arabic = render({}, "ar");
    expect(arabic).toMatch(/<g transform="rotate\(180 [\d.]+ [\d.]+\)">/);
    expect(render()).not.toContain("rotate(180");
    for (const html of [arabic, render()]) expect(html).not.toMatch(/scale\(-1|scaleX\(-1/);
  });

  it("puts each panel's icon on a plate, with its reading's figures and band on a wide drawing (DESIGN §3.7)", () => {
    const html = render({ ...TC_13_2, front_bumper: { microns: null, band: null } });
    const plates = [
      ...html.matchAll(
        /<span class="diagram-pin" data-panel="([^"]*)"[^>]*><span class="diagram-plate" data-state="([^"]*)"/g,
      ),
    ];
    expect(plates.map(([, panel]) => panel).toSorted()).toStrictEqual([...PANEL_IDS].toSorted());
    const readings = [
      ...html.matchAll(/<span class="diagram-reading type-small" data-band="([^"]*)">([\s\S]*?)<\/span><\/span>/g),
    ].map(([, band, reading = ""]) => [band, reading]);
    expect(readings).toHaveLength(12);
    // Its figures alone, in an isolate as the page's figures are: the unit is named once, over it
    expect(readings).toContainEqual(["refinish", '<bdi dir="ltr" class="figures">240</bdi>']);
    expect(readings).toContainEqual(["factory", '<bdi dir="ltr" class="figures">120</bdi>']);
  });

  it("hangs each panel's popover from its pin, its icon's plate and reading, the anchor the pin names (DESIGN §5.2)", () => {
    const html = render();
    const anchorIn = (tag: string) => /--anchor:([^;"]+)/.exec(tag)?.[1];
    for (const panel of PANEL_IDS) {
      const pin = partOf(html, new RegExp(`(<span class="diagram-pin" data-panel="${panel}"[^>]*>)`), panel);
      const popover = partOf(html, new RegExp(`(<div id="${popoverId(ID, panel)}"[^>]*>)`), panel);
      expect(anchorIn(pin), panel).toBe(`--${ID}-${panel}`);
      expect(anchorIn(popover), panel).toBe(anchorIn(pin));
    }
  });

  it("names the readings' unit once, at the end of the upper side label's line, where any panel has one", () => {
    const units = (html: string) =>
      [...html.matchAll(/<p aria-hidden="true" class="diagram-unit">([^<]*)<\/p>/g)].map(([, unit]) => unit);
    expect(units(render(TC_13_2))).toStrictEqual([CATALOGS.en.inspection.diagramUnit]);
    expect(units(render(TC_13_2, "ar"))).toStrictEqual([CATALOGS.ar.inspection.diagramUnit]);
    // It follows the upper side label, on its line
    expect(render(TC_13_2)).toMatch(
      /<div class="[^"]*\bpb-2\b[^"]*"><p>[^<]*<\/p><p aria-hidden="true" class="diagram-unit">/,
    );
    const unread = Object.fromEntries(PANEL_IDS.map((panel) => [panel, { microns: null, band: null }]));
    expect(units(render(unread))).toStrictEqual([]);
  });
});
