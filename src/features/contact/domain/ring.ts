// DESIGN §5.8: Push to Start's dial, a ring of 12 arcs round the WhatsApp logo, concentric with the
// pill's round end, like a start button's lights. The arcs light one after another from 12 o'clock,
// clockwise in both languages (contact.css). It is drawn on its own 36-unit grid, never the icons'
// 256, and drawn at 30 or 36 px with a 2 px stroke at either size, so the gaps between the arcs
// stay open at the smaller.

/** The dial's grid: its viewBox is 0 0 RING_GRID RING_GRID */
export const RING_GRID = 36;

/** How many arcs the ring has */
export const RING_ARCS = 12;

const CENTRE = RING_GRID / 2;
// The stroke's half width inside the grid's edge
const RADIUS = CENTRE - 1;
// Each arc's sweep, in degrees, of the 30 between two arcs' middles
const SWEEP = 14;

/** A point on the ring at the angle, in degrees clockwise from 12 o'clock */
function pointAt(degrees: number): string {
  const radians = (degrees * Math.PI) / 180;
  const x = CENTRE + RADIUS * Math.sin(radians);
  const y = CENTRE - RADIUS * Math.cos(radians);
  return `${x.toFixed(3)} ${y.toFixed(3)}`;
}

/** The ring's arcs as SVG paths, 12 o'clock's first, then clockwise */
export function ringArcs(): string[] {
  return Array.from({ length: RING_ARCS }, (_, index) => {
    const middle = (index * 360) / RING_ARCS;
    return `M${pointAt(middle - SWEEP / 2)}A${RADIUS} ${RADIUS} 0 0 1 ${pointAt(middle + SWEEP / 2)}`;
  });
}
