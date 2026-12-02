import { describe, expect, it } from "vitest";
import { LANDING_ORDER, panelKey } from "@/features/inspection/domain/landing";
import { PANEL_IDS } from "@/lib/db/enums";
import { press } from "../../support/viewer-input";

// The diagram's panels in DESIGN §5.2's landing order, front to rear, and DESIGN §8.2's keys over
// them: the arrow toward the car's rear goes on (Right in English, Left in Arabic, as the drawing
// is turned rather than mirrored), the other goes back, and Home and End go to the ends

const LAST = PANEL_IDS.length - 1;

describe("the landing order", () => {
  it("runs front to rear as DESIGN §5.2 lists it", () => {
    expect(LANDING_ORDER).toStrictEqual([
      "front_bumper",
      "hood",
      "fender_front_left",
      "fender_front_right",
      "door_front_left",
      "door_front_right",
      "roof",
      "door_rear_left",
      "door_rear_right",
      "quarter_rear_left",
      "quarter_rear_right",
      "trunk",
      "rear_bumper",
    ]);
  });

  it("holds each of the 13 panels once", () => {
    expect(LANDING_ORDER).toHaveLength(PANEL_IDS.length);
    expect(new Set(LANDING_ORDER)).toStrictEqual(new Set(PANEL_IDS));
  });
});

describe("panelKey", () => {
  it("goes on toward the rear with ArrowRight in English and ArrowLeft in Arabic", () => {
    expect(panelKey(press("ArrowRight"), "ltr", 0)).toBe(1);
    expect(panelKey(press("ArrowLeft"), "rtl", 0)).toBe(1);
    expect(panelKey(press("ArrowRight"), "ltr", 6)).toBe(7);
  });

  it("goes back toward the front with the other arrow", () => {
    expect(panelKey(press("ArrowLeft"), "ltr", 5)).toBe(4);
    expect(panelKey(press("ArrowRight"), "rtl", 5)).toBe(4);
  });

  it("stops at the first panel and the last", () => {
    expect(panelKey(press("ArrowLeft"), "ltr", 0)).toBe(0);
    expect(panelKey(press("ArrowRight"), "rtl", 0)).toBe(0);
    expect(panelKey(press("ArrowRight"), "ltr", LAST)).toBe(LAST);
    expect(panelKey(press("ArrowLeft"), "rtl", LAST)).toBe(LAST);
  });

  it("goes to the first panel with Home and to the last with End, in either language", () => {
    for (const dir of ["ltr", "rtl"] as const) {
      expect(panelKey(press("Home"), dir, 7), dir).toBe(0);
      expect(panelKey(press("End"), dir, 2), dir).toBe(LAST);
    }
  });

  it("leaves another key, and a key held with Alt, Ctrl or Cmd, to the browser", () => {
    for (const key of ["ArrowUp", "ArrowDown", "Enter", " ", "Tab", "a"]) {
      expect(panelKey(press(key), "ltr", 3), key).toBeNull();
    }
    for (const held of ["altKey", "ctrlKey", "metaKey"] as const) {
      for (const key of ["ArrowLeft", "ArrowRight", "Home", "End"]) {
        expect(panelKey(press(key, { [held]: true }), "ltr", 3), `${held} ${key}`).toBeNull();
      }
    }
  });
});
