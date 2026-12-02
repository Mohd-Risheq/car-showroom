import { describe, expect, it } from "vitest";
import { panelStateKey, rulerAt, rulerEnd } from "@/features/inspection/domain/panel-words";
import { PANEL_STATES } from "@/lib/db/enums";

// The words and the ruler a panel's reading takes on the car page (FR-13, DESIGN §9.2): a reading
// with no stated state is Not declared, a panel with neither Not inspected, and the ruler runs from
// nothing to half again the dealer's refinish band, a reading past its end stopping at it.

const BANDS = { factoryMax: 180, refinishMax: 300 };

describe("a panel's state in words", () => {
  it("is Not declared where the dealer measured the panel and stated no state (FR-13)", () => {
    expect(panelStateKey({ state: "unknown", microns: 240 })).toBe("inspection.notDeclared");
    expect(panelStateKey({ state: "unknown", microns: 0 })).toBe("inspection.notDeclared");
  });

  it("is the state's own words otherwise, Not inspected for a panel with neither", () => {
    expect(panelStateKey({ state: "unknown", microns: null })).toBe("enum.panel_state.unknown");
    for (const state of PANEL_STATES.filter((known) => known !== "unknown")) {
      expect(panelStateKey({ state, microns: 120 }), state).toBe(`enum.panel_state.${state}`);
      expect(panelStateKey({ state, microns: null }), state).toBe(`enum.panel_state.${state}`);
    }
  });
});

describe("a reading's ruler", () => {
  it("runs to half again the dealer's refinish band, wherever the dealer sets it (BR-08)", () => {
    expect(rulerEnd(BANDS)).toBe(450);
    expect(rulerEnd({ factoryMax: 150, refinishMax: 250 })).toBe(375);
  });

  it("places a reading as a share of its length, a reading past either end at that end", () => {
    expect(rulerAt(0, BANDS)).toBe(0);
    expect(rulerAt(180, BANDS)).toBe(0.4);
    expect(rulerAt(300, BANDS)).toBeCloseTo(2 / 3);
    expect(rulerAt(450, BANDS)).toBe(1);
    expect(rulerAt(1999, BANDS)).toBe(1);
    expect(rulerAt(-5, BANDS)).toBe(0);
  });
});
