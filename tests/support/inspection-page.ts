import { expect, type Page } from "@playwright/test";
import { PANEL_IDS, type PanelId } from "../../src/lib/db/enums.ts";
import type { CopyPanel } from "./car-fixture.ts";

// A car page's inspection as the e2e and the visual specs declare and reach it (FR-13): the panels
// of a copy's inspection, and the section's island, which comes in near the screen.

/** Every panel original at 120 µm, but the ones the test names */
export function declaredPanels(changed: Partial<Record<PanelId, CopyPanel>> = {}): Record<PanelId, CopyPanel> {
  return Object.fromEntries(
    PANEL_IDS.map((panel) => [panel, changed[panel] ?? { state: "original", microns: 120 }]),
  ) as Record<PanelId, CopyPanel>;
}

/** Brings the diagram near the screen, so its island comes in, and waits for the island's tab stop */
export async function islandIn(page: Page) {
  const diagram = page.locator("section#inspection .diagram");
  await diagram.scrollIntoViewIfNeeded();
  await expect(diagram.locator('button[data-panel][tabindex="0"]')).toHaveCount(1);
}
