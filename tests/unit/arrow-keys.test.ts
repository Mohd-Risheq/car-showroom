import { describe, expect, it } from "vitest";
import { nextSide, stepFromKey, stepTo } from "@/lib/arrow-keys";
import { press } from "../support/viewer-input";

// The arrow keys across the screen, which follow the page's reading direction: the gallery's photos
// (FR-10.3) and the inspection diagram's panels (DESIGN §8.2) step on with the arrow that points at
// the side the next item waits on

describe("nextSide", () => {
  it("has the next item wait on the right in English and on the left in Arabic (DESIGN §4.6)", () => {
    expect(nextSide("ltr")).toBe(1);
    expect(nextSide("rtl")).toBe(-1);
  });
});

describe("stepFromKey", () => {
  it("goes on with ArrowRight and back with ArrowLeft in English", () => {
    expect(stepFromKey(press("ArrowRight"), "ltr")).toBe(1);
    expect(stepFromKey(press("ArrowLeft"), "ltr")).toBe(-1);
  });

  it("goes on with ArrowLeft and back with ArrowRight in Arabic (TC-10-2)", () => {
    expect(stepFromKey(press("ArrowLeft"), "rtl")).toBe(1);
    expect(stepFromKey(press("ArrowRight"), "rtl")).toBe(-1);
  });

  it("takes no step for another key", () => {
    for (const key of ["ArrowUp", "ArrowDown", "Enter", " ", "Home", "a"]) {
      expect(stepFromKey(press(key), "ltr"), key).toBe(0);
      expect(stepFromKey(press(key), "rtl"), key).toBe(0);
    }
  });

  it("leaves an arrow held with Alt, Ctrl or Cmd to the browser and the system, as Alt+ArrowLeft is Back", () => {
    for (const held of ["altKey", "ctrlKey", "metaKey"] as const) {
      for (const dir of ["ltr", "rtl"] as const) {
        expect(stepFromKey(press("ArrowLeft", { [held]: true }), dir), `${held} ${dir}`).toBe(0);
        expect(stepFromKey(press("ArrowRight", { [held]: true }), dir), `${held} ${dir}`).toBe(0);
      }
    }
  });
});

describe("stepTo", () => {
  it("moves by the step, and stops at the first item and the last", () => {
    expect(stepTo(0, 1, 18)).toBe(1);
    expect(stepTo(5, -1, 18)).toBe(4);
    expect(stepTo(0, -1, 18)).toBe(0);
    expect(stepTo(17, 1, 18)).toBe(17);
    expect(stepTo(3, 0, 18)).toBe(3);
  });
});
