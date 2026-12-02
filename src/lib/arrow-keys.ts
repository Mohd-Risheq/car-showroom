// The arrow keys across the screen, which step through a row of items in the reading direction,
// as the gallery's photos (FR-10.3) and the inspection diagram's panels (DESIGN §8.2) are: the next
// item waits on the side the reading runs to, so ArrowLeft goes on in Arabic. Pure.

/** A key press, as a keyboard event tells it */
export type KeyPress = {
  readonly key: string;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
};

/**
 * The side the next item waits on, as a sign across the screen: the right in English, 1, and the
 * left in Arabic, -1, as the reading direction runs (DESIGN §4.6). The gallery's arrow keys, a swipe
 * and the fullscreen viewer's photos all take it from here.
 */
export function nextSide(dir: "rtl" | "ltr"): 1 | -1 {
  return dir === "rtl" ? -1 : 1;
}

/** The arrow keys across, as a sign across the screen */
const ARROWS_ACROSS = new Map([
  ["ArrowRight", 1],
  ["ArrowLeft", -1],
]);

/**
 * An arrow key's step through the items: on with the arrow that points at the side the next item
 * waits on, so ArrowLeft in Arabic. An arrow held with Alt, Ctrl or Cmd is the browser's or the
 * system's, as Alt+ArrowLeft is Back.
 */
export function stepFromKey({ key, altKey, ctrlKey, metaKey }: KeyPress, dir: "rtl" | "ltr"): -1 | 0 | 1 {
  const side = ARROWS_ACROSS.get(key);
  if (side === undefined || altKey || ctrlKey || metaKey) return 0;
  return side === nextSide(dir) ? 1 : -1;
}

/** The item a step leads to: it stops at the first item and the last */
export function stepTo(index: number, step: number, count: number): number {
  return Math.min(Math.max(index + step, 0), count - 1);
}
