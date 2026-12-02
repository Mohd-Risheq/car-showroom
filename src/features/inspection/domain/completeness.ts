import type { MechState, PanelState } from "@/lib/db/enums";

// BR-07: an inspection is as complete as the number of its items with a known state, of 13 panels
// and 3 mechanical items. The cards' badge and filter and the car page's label read the count: an
// inspection is Inspected with every item known, a Partial inspection with some, and has no label
// with none (FR-13.5a), as a car without an inspection has none.

/** The items an inspection states: 13 panels and the chassis, engine and gearbox */
export const INSPECTION_ITEMS = 16;

/** BR-07: how many of the items have a known state */
export function inspectionFilled(states: readonly (PanelState | MechState)[]): number {
  return states.filter((state) => state !== "unknown").length;
}

/** BR-07's label: Inspected or Partial inspection */
export type InspectionLabel = "inspected" | "partial";

/** BR-07's label for an inspection with as many items known, or for a car without one (null) */
export function inspectionLabel(filled: number | null): InspectionLabel | null {
  if (filled === null || filled === 0) return null;
  return filled === INSPECTION_ITEMS ? "inspected" : "partial";
}
