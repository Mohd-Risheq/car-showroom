import { expect, type Page, test } from "@playwright/test";
import { CATALOGS } from "../support/catalogs.ts";
import { footerHoursIn, OPEN_HOURS } from "../support/e2e-page.ts";

// The public shell's approved looks (SRS §16.2 step 6): the 404, which draws the whole shell around
// it, in both languages on every project, and the phone menu, open, on the phone projects. The
// footer's year is masked, so a new year changes no baseline, and the page's clock is a fixed hour
// inside the seed's, so the footer's hours say the showroom is open and mark the same day. Motion is
// reduced, so the 404's scan line rests where its crossing ends (DESIGN §7.2.11).

const LOCALES = ["ar", "en"] as const;
/** Below this width the header folds its links into the menu (FR-02.7) */
const MENU_BELOW = 768;

const year = (page: Page) => page.locator("footer").getByText(/^©/);

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime(OPEN_HOURS);
});

for (const locale of LOCALES) {
  test(`the 404 in ${locale}`, async ({ page }) => {
    await page.goto(`/${locale}/nothing`);
    await footerHoursIn(page, locale);
    await expect(page).toHaveScreenshot(`not-found-${locale}.png`, { fullPage: true, mask: [year(page)] });
  });

  test(`the phone menu, open, in ${locale}`, async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) >= MENU_BELOW, "the header shows its links from 768 px");
    await page.goto(`/${locale}`);
    await page.getByRole("button", { name: CATALOGS[locale].nav.menu }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page).toHaveScreenshot(`menu-${locale}.png`);
  });
}
