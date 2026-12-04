import { describe, expect, it } from "vitest";
import { RING_ARCS, RING_GRID, ringArcs } from "@/features/contact/domain/ring";

// Push to Start's dial (DESIGN §5.8): 12 arcs on a ring inside its own grid, 12 o'clock's first,
// then clockwise, each the same sweep, evenly apart

/** An arc's start and end points */
function endsOf(path: string): { start: [number, number]; end: [number, number]; radius: number } {
  const match = /^M([\d.]+) ([\d.]+)A([\d.]+) [\d.]+ 0 0 1 ([\d.]+) ([\d.]+)$/.exec(path);
  if (match === null) throw new Error(`Not an arc: ${path}`);
  const [, x1, y1, radius, x2, y2] = match.map(Number);
  return { start: [x1 ?? 0, y1 ?? 0], end: [x2 ?? 0, y2 ?? 0], radius: radius ?? 0 };
}

/** A point's angle, in degrees clockwise from 12 o'clock, from 0 to 360 */
function angleOf([x, y]: [number, number]): number {
  const centre = RING_GRID / 2;
  const degrees = (Math.atan2(x - centre, centre - y) * 180) / Math.PI;
  return (degrees + 360) % 360;
}

describe("ringArcs", () => {
  it("draws 12 arcs inside the grid, its stroke clear of the edge", () => {
    const arcs = ringArcs();
    expect(arcs).toHaveLength(RING_ARCS);
    for (const arc of arcs) {
      const { start, end, radius } = endsOf(arc);
      expect(radius).toBe(RING_GRID / 2 - 1);
      for (const coordinate of [...start, ...end]) {
        expect(coordinate).toBeGreaterThanOrEqual(1);
        expect(coordinate).toBeLessThanOrEqual(RING_GRID - 1);
      }
    }
  });

  it("starts at 12 o'clock and goes clockwise, each arc sweeping clockwise", () => {
    const middles = ringArcs().map((arc) => {
      const { start, end } = endsOf(arc);
      const from = angleOf(start);
      const to = angleOf(end);
      // An arc's sweep, clockwise from its start to its end
      expect((to - from + 360) % 360).toBeCloseTo(14, 1);
      return (from + ((to - from + 360) % 360) / 2) % 360;
    });
    middles.forEach((middle, index) => expect(middle).toBeCloseTo(index * 30, 1));
  });
});
