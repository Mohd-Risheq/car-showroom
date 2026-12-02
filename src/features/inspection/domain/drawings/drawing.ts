import type { PanelId } from "@/lib/db/enums";

// DESIGN §3.7's car drawings: the car seen from above with its sides folded out, the plan of nose,
// hood, roof, trunk and tail down the middle and each side's panels along that side's long edge,
// the front at the left and the left side at the bottom. Each drawing is in its own units, as an
// SVG viewBox is. Its 13 panels are closed paths and its details, the glass, lights, wheels and
// trim, quiet shapes among them. Pure data: the page's diagram draws it as SVG, and the scan
// (T-39), the editor (T-50), the window card (T-55) and the reel (T-66) read it too, as a Path2D
// takes a path's d. The rules each drawing keeps are tests/unit/inspection/drawings.test.ts's.

/** A box in the drawing's units: its left, top, width and height */
export type Box = readonly [x: number, y: number, width: number, height: number];

/** A point in the drawing's units */
export type Point = readonly [x: number, y: number];

export type PanelDrawing = {
  /** The panel's outline, one closed path: where a tap opens the panel */
  readonly outline: string;
  /** What the panel cuts out of its outline, drawn with it by the even-odd rule: a door's window, or
   * the glass a van's tailgate carries. Never past the outline, so the panel's state stays in it */
  readonly more?: string;
  /** The outline's bounding box: the panel's button */
  readonly box: Box;
  /** A box wholly inside the panel, at least 24 px square on a 288 px drawing: its icon's room */
  readonly safe: Box;
  /** Where the panel's icon sits, inside its safe box: its pin, which its popover hangs from */
  readonly icon: Point;
  /** How far along the car the panel's leading edge is, from the front (0) to the tail (1): where
   * the scan lands it (DESIGN §5.2) */
  readonly lead: number;
};

/** A detail's kind: glass and lights are a dark tone in a fine line, wheels rings, trim the body's
 * parts in no panel's state, as a bumper's wrap onto the sides, and a seam a line on a panel, as a
 * pickup's bed has */
export type DetailKind = "glass" | "light" | "wheel" | "trim" | "seam";

export type DrawingDetail = {
  readonly kind: DetailKind;
  /** Unique in its drawing */
  readonly id: string;
  readonly d: string;
};

export type BodyDrawing = {
  readonly width: number;
  readonly height: number;
  readonly panels: Readonly<Record<PanelId, PanelDrawing>>;
  readonly details: readonly DrawingDetail[];
};
