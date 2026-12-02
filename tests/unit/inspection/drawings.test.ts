import { describe, expect, it } from "vitest";
import { DRAWINGS, drawingFor } from "@/features/inspection/domain/drawings";
import type { BodyDrawing } from "@/features/inspection/domain/drawings/drawing";
import { LANDING_ORDER } from "@/features/inspection/domain/landing";
import { BODY_TYPES, type BodyType, PANEL_IDS } from "@/lib/db/enums";
import { boundsOf, flatten, insideEvenOdd, type Polygon } from "../../support/svg-path";

// DESIGN §3.7 and §8's rules for each car drawing: its 13 panels, each one closed outline whose box
// is the outline's; each panel's state inside its outline, what it adds cut out of it, so a
// bumper's wrap onto the sides is trim, in no panel's state; a safe box inside its panel and no
// other part, at least 24 px square on a 288 px drawing, a 320 px phone's, with the panel's icon in
// it; each lead at its panel's leading edge, rising in landing order (DESIGN §5.2); no outline over
// another, as a tap opens one panel; and the whole drawing inside its own box. Every body type has
// its drawing, a convertible the coupe's and a truck the pickup's, whose bed is drawn in the
// trunk's place.

/** A 320 px phone's drawing, inside the page's 16 px margins */
const PHONE = 288;

/** Points along each side of a safe box */
const GRID = 9;

/** The spacing of the points the outlines are checked at, in the drawing's units */
const STEP = 2;

/** The points of a box, on a grid of GRID by GRID, a hair inside its edges */
function pointsOf([x, y, width, height]: readonly number[]): Array<[number, number]> {
  const along = (start: number, size: number, index: number) =>
    Math.min(Math.max(start + (size * index) / (GRID - 1), start + 1e-3), start + size - 1e-3);
  return Array.from({ length: GRID * GRID }, (_, index) => [
    along(x ?? 0, width ?? 0, index % GRID),
    along(y ?? 0, height ?? 0, Math.floor(index / GRID)),
  ]);
}

const within = (box: readonly number[], [px, py]: readonly [number, number]) => {
  const [x = 0, y = 0, width = 0, height = 0] = box;
  return px >= x && px <= x + width && py >= y && py <= y + height;
};

describe.each(Object.entries(DRAWINGS) as Array<[string, BodyDrawing]>)("the %s drawing", (_, drawing) => {
  const panels = PANEL_IDS.map((id) => ({ id, ...drawing.panels[id] }));
  const shapes = new Map(panels.map((panel) => [panel.id, flatten(`${panel.outline} ${panel.more ?? ""}`)]));
  const outlines = new Map(panels.map((panel) => [panel.id, flatten(panel.outline)]));
  const solid = drawing.details.filter((detail) => detail.kind !== "seam").map((detail) => flatten(detail.d));
  const shapeOf = (id: (typeof PANEL_IDS)[number]): Polygon[] => shapes.get(id) ?? [];

  it("has the 13 panels, each one closed outline whose box is the outline's", () => {
    expect(Object.keys(drawing.panels).toSorted()).toStrictEqual([...PANEL_IDS].toSorted());
    for (const panel of panels) {
      expect(panel.outline.match(/[Mm]/g), panel.id).toHaveLength(1);
      expect(panel.outline.trimEnd(), panel.id).toMatch(/[Zz]$/);
      const bounds = boundsOf(flatten(panel.outline, 64));
      panel.box.forEach((value, index) => expect(value, panel.id).toBeCloseTo(bounds[index] ?? Number.NaN, 1));
    }
  });

  it("keeps each panel's state inside its outline, so a bumper's wrap onto the sides is trim", () => {
    for (const panel of panels) {
      // What a panel adds to its outline is cut out of it, as a door's window
      const outline = outlines.get(panel.id) ?? [];
      for (const point of flatten(panel.more ?? "").flat()) {
        expect(insideEvenOdd(point, outline), `${panel.id} at ${point.join(", ")}`).toBe(true);
      }
    }
    const wraps = drawing.details.filter(({ kind, id }) => kind === "trim" && /^(front|rear)_bumper_wrap_/.test(id));
    expect(wraps.map(({ id }) => id).toSorted()).toStrictEqual([
      "front_bumper_wrap_left",
      "front_bumper_wrap_right",
      "rear_bumper_wrap_left",
      "rear_bumper_wrap_right",
    ]);
  });

  it("gives each panel a safe box of 24 px square on a phone, inside the panel alone, with its icon", () => {
    const scale = PHONE / drawing.width;
    for (const panel of panels) {
      const [, , width, height] = panel.safe;
      expect(Math.min(width, height) * scale, panel.id).toBeGreaterThanOrEqual(24);
      for (const point of pointsOf(panel.safe)) {
        expect(insideEvenOdd(point, shapeOf(panel.id)), `${panel.id} at ${point.join(", ")}`).toBe(true);
        const others = panels.filter((other) => other.id !== panel.id && insideEvenOdd(point, shapeOf(other.id)));
        expect(
          others.map((other) => other.id),
          panel.id,
        ).toStrictEqual([]);
        expect(
          solid.filter((detail) => insideEvenOdd(point, detail)),
          panel.id,
        ).toStrictEqual([]);
      }
      expect(within(panel.safe, panel.icon), panel.id).toBe(true);
    }
  });

  it("puts each panel's lead at its leading edge, rising front to rear in landing order", () => {
    const xs = [...shapes.values()].flat(2).map(([x]) => x);
    const [front, tail] = [Math.min(...xs), Math.max(...xs)];
    for (const panel of panels) {
      const [left] = boundsOf(shapeOf(panel.id));
      expect(panel.lead, panel.id).toBeCloseTo((left - front) / (tail - front), 2);
    }
    const leads = LANDING_ORDER.map((id) => drawing.panels[id].lead);
    expect(leads).toStrictEqual(leads.toSorted((a, b) => a - b));
  });

  it("keeps the outlines apart, so a tap opens one panel, and the drawing inside its box", () => {
    const overlaps: string[] = [];
    for (let x = STEP / 2; x < drawing.width; x += STEP) {
      for (let y = STEP / 2; y < drawing.height; y += STEP) {
        const under = panels.filter(
          (panel) => within(panel.box, [x, y]) && insideEvenOdd([x, y], outlines.get(panel.id) ?? []),
        );
        if (under.length > 1) overlaps.push(`${under.map((panel) => panel.id).join(" and ")} at ${x}, ${y}`);
      }
    }
    expect(overlaps).toStrictEqual([]);
    const points = [...shapes.values(), ...drawing.details.map((detail) => flatten(detail.d))].flat(2);
    for (const [x, y] of points) expect(within([0, 0, drawing.width, drawing.height], [x, y])).toBe(true);
  });
});

/** The drawing each body type takes: its own, but a convertible's the coupe and a truck's the pickup */
const DRAWN_AS = {
  suv: "suv",
  sedan: "sedan",
  hatchback: "hatchback",
  pickup: "pickup",
  coupe: "coupe",
  convertible: "coupe",
  van: "van",
  truck: "pickup",
} as const satisfies Record<BodyType, string>;

describe("the drawings", () => {
  it("draw the six bodies DESIGN §3.7 names, a convertible as the coupe and a truck as the pickup", () => {
    expect(Object.keys(DRAWINGS).toSorted()).toStrictEqual(["coupe", "hatchback", "pickup", "sedan", "suv", "van"]);
    expect(new Set(Object.values(DRAWINGS)).size, "each its own drawing").toBe(6);
    for (const bodyType of BODY_TYPES) expect(drawingFor(bodyType), bodyType).toBe(DRAWINGS[DRAWN_AS[bodyType]]);
  });

  it("draw a pickup's trunk as its bed, ribbed, where the sedan's is plain (FR-13)", () => {
    const points = (d: string) => flatten(d).flat();
    const seamsIn = ({ details, panels }: BodyDrawing) =>
      details.filter(({ kind, d }) => kind === "seam" && points(d).every((point) => within(panels.trunk.box, point)));
    expect(seamsIn(DRAWINGS.pickup).length).toBeGreaterThanOrEqual(3);
    expect(seamsIn(DRAWINGS.sedan)).toStrictEqual([]);
  });
});
