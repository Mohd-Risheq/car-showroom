import { describe, expect, it } from "vitest";
import { INSPECTION_ITEMS, inspectionFilled, inspectionLabel } from "@/features/inspection/domain/completeness";
import { micronBand } from "@/features/inspection/domain/micron-band";
import { panelCounts } from "@/features/inspection/domain/panel-counts";
import { MECH_STATES, PANEL_IDS, PANEL_STATES, type PanelState } from "@/lib/db/enums";

// BR-07's completeness and its label, the counts of the panels in each state, and BR-08's advisory
// bands, which the cards and the car page share

describe("BR-07: an inspection's completeness", () => {
  it("counts the 13 panels and 3 mechanical items", () => {
    expect(INSPECTION_ITEMS).toBe(PANEL_IDS.length + 3);
  });

  it("counts every item whose state is known, and none that is unknown", () => {
    const known = [...PANEL_STATES, ...MECH_STATES].filter((state) => state !== "unknown");
    expect(inspectionFilled(known)).toBe(known.length);
    expect(inspectionFilled(["unknown", "original", "unknown", "issue"])).toBe(2);
    expect(inspectionFilled([])).toBe(0);
  });
});

describe("BR-07: an inspection's label", () => {
  it("is Inspected only when all 16 items are known", () => {
    expect(inspectionLabel(INSPECTION_ITEMS)).toBe("inspected");
  });

  it("is Partial inspection while some items are known and some aren't (FR-13.5)", () => {
    for (const filled of [1, 3, 9, 13, 15]) expect(inspectionLabel(filled), String(filled)).toBe("partial");
  });

  it("is none while no item is known, and for a car without an inspection (FR-13.5a, FR-13.6)", () => {
    expect(inspectionLabel(0)).toBeNull();
    expect(inspectionLabel(null)).toBeNull();
  });
});

describe("the panels' counts", () => {
  it("counts the panels in each state, a state with none at 0", () => {
    const states: PanelState[] = [
      "touch_up",
      "repainted",
      "repainted",
      "unknown",
      ...Array<PanelState>(9).fill("original"),
    ];
    expect(panelCounts(states.map((state) => ({ state })))).toStrictEqual({
      original: 9,
      touch_up: 1,
      repainted: 2,
      replaced: 0,
      unknown: 1,
    });
  });
});

describe("BR-08: a paint reading's band", () => {
  const bands = { factoryMax: 180, refinishMax: 300 };

  it("is factory up to factoryMax, refinish up to refinishMax, and filler above (TC-13-2)", () => {
    expect(micronBand(0, bands)).toBe("factory");
    expect(micronBand(180, bands)).toBe("factory");
    expect(micronBand(181, bands)).toBe("refinish");
    expect(micronBand(240, bands)).toBe("refinish");
    expect(micronBand(300, bands)).toBe("refinish");
    expect(micronBand(301, bands)).toBe("filler");
  });

  it("follows the dealer's own bands", () => {
    expect(micronBand(200, { factoryMax: 220, refinishMax: 400 })).toBe("factory");
    expect(micronBand(350, { factoryMax: 120, refinishMax: 340 })).toBe("filler");
  });
});
