import { expect, type Locator, type Page } from "@playwright/test";
import type { IngestedEvent } from "../../src/lib/analytics/events.ts";
import type { AppLocale } from "../../src/lib/i18n/locales.ts";
import { CATALOGS } from "./catalogs.ts";
import { serverSetting } from "./server-env.ts";

// What the public site's journeys share: how long a test waits for what must not come, the width
// the desktop's layout starts at, the wait for a page to run, and for the English offer to have its
// room, the key that moves the focus on, the footer's link to the privacy page and its hours at a
// fixed hour, a page's canonical address, the beacons a page sends (FR-47), and Share made to copy,
// as it does in a browser without a share sheet (FR-09.11).

declare global {
  interface Window {
    /** The texts Share wrote to the clipboard, in order (copyOnShare) */
    copied: string[];
  }
}

/**
 * How long a test waits for something that must not come, such as a beacon, a request or a toast.
 * What the page does send comes far sooner.
 */
export const QUIET = 1500;

/** The width the desktop's layout starts at: tokens.css's lg (DESIGN §8) */
export const DESKTOP_FROM = 1024;

/** Waits for the page to hydrate: the toaster's region comes once it has */
export const hydrated = (page: Page, locale: AppLocale) =>
  expect(page.getByRole("region", { name: CATALOGS[locale].common.notifications })).toBeAttached();

/**
 * Waits for a car's page's own content to hydrate, which can come well after the toaster's
 * (hydrated): the running panel says it shows once the title block's actions have gone up, below
 * 1024 px too, where it isn't drawn (sticky-panel.tsx). Leaves the page at its top, the panel saying
 * it doesn't show.
 */
export async function carPageHydrated(page: Page) {
  const panel = page.locator("[data-sticky-contact]");
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await expect(panel).toHaveAttribute("data-shown");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(panel).not.toHaveAttribute("data-shown");
}

/**
 * Appends to its car page a copy of a holder's markup without the shell's mark (D-054): no code of
 * its own marks the copy, as none marks the server's markup of a page a link left before its code
 * came, nor what React draws anew in a page it keeps out of sight
 */
export const copyIntoCarPage = (holder: Locator) =>
  holder.evaluate((element) => {
    const copy = element.cloneNode(true) as Element;
    copy.removeAttribute("data-away");
    element.closest("[data-car]")?.append(copy);
  });

/**
 * Waits for the English offer on an Arabic page, and for the room the page keeps for it at its end
 * and in its scroll padding, which comes once the card is measured, the frame after it comes in
 * (locale-prompt.tsx). Sooner, a scroll near the page's end stops short, and the focus can scroll
 * in under the card.
 */
export async function offerShown(page: Page) {
  await expect(page.locator("[data-locale-prompt]")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue("--prompt-height")))
    .not.toBe("");
}

/** The key that moves the focus on: Safari moves to links and buttons with Option-Tab */
export const tabKey = (browserName: string) => (browserName === "webkit" ? "Alt+Tab" : "Tab");

/** The footer's link to the privacy page */
export const privacyLink = (page: Page, locale: AppLocale): Locator =>
  page.locator("footer").getByRole("link", { name: CATALOGS[locale].footer.privacy, exact: true });

/**
 * Tuesday 22 December 2026 at 10:00 in Amman, inside the seed's hours, Saturday to Thursday 09:00 to
 * 21:00 (seed/settings.json): a moment for a page's clock, so the footer says the same each time
 */
export const OPEN_HOURS = new Date("2026-12-22T10:00:00+03:00");

/**
 * Lets the footer's open-now line come in, as it does once near the screen, and mark today's hours,
 * the page's clock at OPEN_HOURS, then scrolls back to the top, so a screenshot of the whole page
 * shows them the same each time
 */
export async function footerHoursIn(page: Page, locale: AppLocale) {
  const hours = page.locator("footer [data-hours]");
  await hours.scrollIntoViewIfNeeded();
  await expect(hours.getByText(CATALOGS[locale].visit.openNow, { exact: true })).toBeVisible();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
}

/** The page's canonical address, on the site's origin (SRS §15.1) */
export const canonical = (path: string) => new URL(path, serverSetting("NEXT_PUBLIC_SITE_URL")).href;

/** The beacons the page sends to API-03 from now on, as their bodies: the event's, or every one */
export function watchBeacons(page: Page, event?: IngestedEvent): () => unknown[] {
  const bodies: { e: string }[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/events") bodies.push(request.postDataJSON() as { e: string });
  });
  return () => bodies.filter(({ e }) => event === undefined || e === event);
}

/**
 * Takes the share sheet away and stubs the clipboard, so Share copies the car's address, and gives
 * what it copied
 */
export async function copyOnShare(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const copied: string[] = [];
    Object.defineProperty(window, "copied", { value: copied });
    Object.defineProperty(Navigator.prototype, "share", { configurable: true, value: undefined });
    Object.defineProperty(Navigator.prototype, "clipboard", {
      configurable: true,
      get: () => ({
        writeText: (text: string) => {
          copied.push(text);
          return Promise.resolve();
        },
      }),
    });
  });
  return () => page.evaluate(() => window.copied);
}
