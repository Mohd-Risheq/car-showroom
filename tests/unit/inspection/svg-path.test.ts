import { describe, expect, it } from "vitest";
import { flatten, insideEvenOdd } from "../../support/svg-path";

// The path reader the drawings' tests rest on (svg-path.ts): the drawings' own commands as
// polygons, and a throw on any other command or a number missing, so a drawing written otherwise
// fails its tests for that reason, never with points that aren't numbers.

describe("the drawings' path reader", () => {
  it("reads absolute moves, lines, cubic curves and closes, a polygon a subpath", () => {
    expect(flatten("M 0 0 L 10 0 L 10 10 Z M 20 20 L 30 20 L 30 30 Z")).toStrictEqual([
      [
        [0, 0],
        [10, 0],
        [10, 10],
      ],
      [
        [20, 20],
        [30, 20],
        [30, 30],
      ],
    ]);
    // The pairs after a move's are lines, and a curve's end its last point
    expect(flatten("M 0 0 10 0 C 10 10 0 10 0 0 Z", 2)).toStrictEqual([
      [
        [0, 0],
        [10, 0],
        [5, 7.5],
        [0, 0],
      ],
    ]);
  });

  it("throws on a command the drawings aren't written in, and on a number missing", () => {
    const others = [
      "M 0 0 H 10 V 10 Z",
      "m 0 0 l 10 0 l 0 10 z",
      "M 0 0 Q 5 5 10 0 Z",
      "M 0 0 C 0 5 5 5 5 0 S 10 -5 10 0 Z",
      "M 0 0 A 5 5 0 015 5 Z",
      "M 0 0 L 10 Z",
      "M 0 0 L 10 0 Z 5 5",
      "0 0 L 10 0",
    ];
    for (const d of others) expect(() => flatten(d), d).toThrow();
  });

  it("tells a point inside from one outside by the even-odd rule, a subpath inside another a hole", () => {
    const framed = flatten("M 0 0 L 10 0 L 10 10 L 0 10 Z M 3 3 L 7 3 L 7 7 L 3 7 Z");
    expect(insideEvenOdd([1, 1], framed)).toBe(true);
    expect(insideEvenOdd([5, 5], framed)).toBe(false);
    expect(insideEvenOdd([11, 5], framed)).toBe(false);
  });
});
