import { type KeyPress, stepFromKey, stepTo } from "@/lib/arrow-keys";
import type { PanelId } from "@/lib/db/enums";

// DESIGN §5.2's landing order: the 13 panels front to rear, by the edge of each that a scan from
// the car's front crosses first, which the diagram's buttons follow in the page's order (FR-14.6)
// and its keys step through (DESIGN §8.2). The drawing has the car's front at the inline-start in
// both languages, turned rather than mirrored in Arabic, so the arrow toward the rear is the one
// that points to where the reading runs, as the gallery's next photo is (lib/arrow-keys.ts).

export const LANDING_ORDER = [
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
] as const satisfies readonly PanelId[];

/** The keys that go to the first panel and the last */
const ENDS = new Map([
  ["Home", 0],
  ["End", LANDING_ORDER.length - 1],
]);

/**
 * The panel, by its place in the landing order, that a key press moves to from the one at index:
 * the arrow toward the rear goes on and the other back, stopping at the ends, and Home and End go
 * to them; null for a key that isn't the diagram's, or one held with Alt, Ctrl or Cmd, which is the
 * browser's or the system's
 */
export function panelKey(press: KeyPress, dir: "rtl" | "ltr", index: number): number | null {
  if (press.altKey || press.ctrlKey || press.metaKey) return null;
  const end = ENDS.get(press.key);
  if (end !== undefined) return end;
  const step = stepFromKey(press, dir);
  return step === 0 ? null : stepTo(index, step, LANDING_ORDER.length);
}
