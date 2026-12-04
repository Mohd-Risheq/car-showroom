import type { Locator, Page } from "@playwright/test";

// What the public pages' journeys check of their layout: a page at each of a list of sizes, how far
// it reaches past the screen sideways (WCAG 1.4.10), the icons it shows (DESIGN §3.6), how much of
// the screen its sticky chrome covers and may cover (DESIGN §8.4), and the lines a text takes, a
// line too long for its box cut short

/** DESIGN §8.4: all sticky chrome together covers at most a quarter of the screen's height */
export const STICKY_BUDGET = 0.25;

/**
 * How much of the screen's height the sticky chrome in view covers: the header, the action bar or
 * the running panel, and the English offer
 */
export const stickyCover = (page: Page) =>
  page.evaluate(() =>
    ["[data-site-header]", "[data-action-bar]", "[data-sticky-contact]", "[data-locale-prompt]"]
      .map((selector) => document.querySelector(selector))
      .reduce((covered, element) => {
        if (element === null || !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
          return covered;
        }
        const box = element.getBoundingClientRect();
        return covered + Math.max(0, Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0));
      }, 0),
  );

/** DESIGN §10.2's widths, and one between 768 and 1024, where the header's row is fullest */
export const REFLOW_WIDTHS = [320, 360, 390, 768, 900, 1024, 1440] as const;

/**
 * Loads a page at each size in turn, then checks it there: a visit at the first size and a reload at
 * each after. A second visit to an address in Firefox comes from its cache while the cache
 * revalidates it, as next start's pages allow, and Playwright can wait on that request for good
 * (D-047).
 */
export async function atEachSize(
  page: Page,
  url: string,
  sizes: readonly (readonly [width: number, height: number])[],
  check: (width: number, height: number) => Promise<void>,
) {
  for (const [index, [width, height]] of sizes.entries()) {
    await page.setViewportSize({ width, height });
    if (index === 0) await page.goto(url);
    else await page.reload();
    await check(width, height);
  }
}

/** atEachSize at each width, 800 px tall */
export function atEachWidth(
  page: Page,
  url: string,
  widths: readonly number[],
  check: (width: number) => Promise<void>,
) {
  const sizes = widths.map((width) => [width, 800] as const);
  return atEachSize(page, url, sizes, check);
}

/**
 * How far the page reaches past the screen sideways, in px. A phone's layout viewport grows with
 * what overflows, so the measure is the root's box, the screen's width.
 */
export const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Phosphor's icons, drawn on a 256 unit square, each one the page shows, by the control it is in */
export const iconSizes = (page: Page) =>
  page.locator('svg[viewBox="0 0 256 256"]').evaluateAll((elements) =>
    elements.flatMap((icon) => {
      const { width, height } = icon.getBoundingClientRect();
      const control = icon.closest("a, button, summary");
      const name = control?.getAttribute("aria-label") ?? control?.textContent ?? "";
      return width === 0 ? [] : [{ name, width, height }];
    }),
  );

/**
 * The lines an element's words take, by where each starts: its text's own line boxes, as a range
 * over the element would take in the boxes of the spans round its words too
 */
export const textLines = (element: Locator) =>
  element.evaluate((node) => {
    const tops = new Set<number>();
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      // The space between two spans is no line of its own
      if (text.textContent?.trim() === "") continue;
      const range = document.createRange();
      range.selectNodeContents(text);
      for (const { top, width } of range.getClientRects()) if (width > 0) tops.add(Math.round(top));
    }
    return tops.size;
  });

/**
 * How an element shows a line too long for it: what it does with the overflow sideways and at the
 * line's end, and whether its text reaches past its box, which a cut leaves to the ellipsis
 */
export const textCut = (element: Locator) =>
  element.evaluate((node) => {
    const { overflowX, textOverflow } = getComputedStyle(node);
    return { overflowX, textOverflow, cut: node.scrollWidth > node.clientWidth };
  });
