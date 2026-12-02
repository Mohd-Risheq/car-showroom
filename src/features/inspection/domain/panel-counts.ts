import type { PanelState } from "@/lib/db/enums";

// The inspection report's counts (DESIGN §5.2, §7.2.3): how many of the 13 panels are in each
// state, which inspection.counts and inspection.unknownCount show, and FR-14's scan ticks up to.

/** How many of the panels are in each state */
export function panelCounts(panels: readonly { readonly state: PanelState }[]): Readonly<Record<PanelState, number>> {
  const count = (state: PanelState) => panels.filter((panel) => panel.state === state).length;
  return {
    original: count("original"),
    touch_up: count("touch_up"),
    repainted: count("repainted"),
    replaced: count("replaced"),
    unknown: count("unknown"),
  };
}
