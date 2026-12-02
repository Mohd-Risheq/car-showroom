import type { PanelState } from "@/lib/db/enums";
import type { MicronBands } from "@/lib/validation/settings";

// The words and the ruler a panel's reading takes on the car page (FR-13, DESIGN §9.2): a panel
// with a paint reading and no stated state is Not declared, in the table, its popover and its
// button's name, as the dealer measured it without saying what it is; one with neither keeps Not
// inspected. A reading's ruler runs from nothing to half again the dealer's last band, so the
// bands sit where a buyer can compare them, and a reading past its end stops at it.

/** The catalog's words for a panel's state: Not declared where it has a reading and no state */
export function panelStateKey(panel: {
  readonly state: PanelState;
  readonly microns: number | null;
}): "inspection.notDeclared" | `enum.panel_state.${PanelState}` {
  return panel.state === "unknown" && panel.microns !== null
    ? "inspection.notDeclared"
    : `enum.panel_state.${panel.state}`;
}

/** Where a reading's ruler ends: half again past the dealer's refinish band */
export function rulerEnd({ refinishMax }: MicronBands): number {
  return refinishMax * 1.5;
}

/** Where on the ruler a reading sits, from its start (0) to its end (1) */
export function rulerAt(microns: number, bands: MicronBands): number {
  return Math.min(Math.max(microns, 0), rulerEnd(bands)) / rulerEnd(bands);
}
