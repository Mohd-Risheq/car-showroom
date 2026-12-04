import { expect, type Page, test } from "@playwright/test";
import sharp from "sharp";
import { CarFixtures } from "../support/car-fixture.ts";
import { hydrated } from "../support/e2e-page.ts";
import { declaredPanels, islandIn } from "../support/inspection-page.ts";

// FR-13's inspection report's approved looks (DESIGN §5.2, §7.2.3), in both languages on every
// project: the section of a car whose panels show all five states, declared on a fixed day; its
// diagram in grayscale, where each state still reads by its pattern and its icon alone
// (TC-13-6), grayed from its screenshot as CSS's grayscale() grays a page; and a panel's popover
// open, its reading on the dealer's bands, hanging under its panel's pin, its icon and reading,
// with the caret at the icon on a wide drawing, and docked under a phone's. The page's header, a
// car's action bar and its running panel, fixed over the section, are hidden while a screenshot is
// taken, with the popover's clip under them (page-chrome.css). Motion is reduced.

const LOCALES = ["ar", "en"] as const;

const fixtures = new CarFixtures();
test.afterEach(() => fixtures.remove());

const CHROME_HIDDEN = "tests/visual/page-chrome.css";

/** CSS's grayscale() at full strength: a pixel's red, green and blue each become this weighing of the three */
const GRAY: [number, number, number] = [0.2126, 0.7152, 0.0722];

/** Every state on one car: touch-up, repainted, replaced and not inspected, the rest original */
const PANELS = declaredPanels({
  front_bumper: { state: "touch_up", microns: 150 },
  hood: { state: "repainted", microns: 240 },
  door_front_left: { state: "replaced", microns: 330 },
  roof: { state: "unknown" },
});

const section = (page: Page) => page.locator("section#inspection");

/** Opens the car's page, hydrated, with the section's island in */
async function openSection(page: Page, locale: "ar" | "en") {
  const slug = await fixtures.copy("s01", "published", {
    inspection: {
      inspectedOn: "2026-10-07",
      panels: PANELS,
      mechanical: { chassis: "sound", engine: "notes", gearbox: "issue" },
    },
  });
  await page.goto(`/${locale}/cars/${slug}`);
  await hydrated(page, locale);
  await islandIn(page);
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

for (const locale of LOCALES) {
  test(`the inspection report of a car in every state, in ${locale}`, async ({ page }) => {
    await openSection(page, locale);
    await expect(section(page)).toHaveScreenshot(`inspection-${locale}.png`, { stylePath: CHROME_HIDDEN });
  });

  test(`the diagram in grayscale, its states told apart by pattern and icon (TC-13-6), in ${locale}`, async ({
    page,
  }) => {
    await openSection(page, locale);
    await page.addStyleTag({ path: CHROME_HIDDEN });
    // Grayed from its screenshot, not by a filter on the page: under one, WebKit at a laptop's size draws
    // so slowly on a busy machine that its screenshot can't settle in time
    const drawing = await section(page)
      .locator(".diagram")
      .screenshot({ caret: "hide", animations: "disabled", scale: "css" });
    const gray = await sharp(drawing).removeAlpha().recomb([GRAY, GRAY, GRAY]).png().toBuffer();
    // A buffer takes none of the config's screenshot options, so it's given their allowance
    expect(gray).toMatchSnapshot(`inspection-grayscale-${locale}.png`, { maxDiffPixelRatio: 0.002 });
  });

  test(`a repainted panel's popover, its reading on the dealer's bands, in ${locale}`, async ({ page }) => {
    await openSection(page, locale);
    await section(page).locator('button[data-panel="hood"]').click();
    await expect(section(page).getByRole("dialog")).toBeVisible();
    await expect(section(page)).toHaveScreenshot(`inspection-popover-${locale}.png`, { stylePath: CHROME_HIDDEN });
  });
}
