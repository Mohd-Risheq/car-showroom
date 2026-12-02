import { expect, type Locator, type Page, test } from "@playwright/test";
import { DRAWINGS } from "../../src/features/inspection/domain/drawings/index.ts";
import { LANDING_ORDER } from "../../src/features/inspection/domain/landing.ts";
import { type BodyType, PANEL_IDS, type PanelId } from "../../src/lib/db/enums.ts";
import type { AppLocale } from "../../src/lib/i18n/locales.ts";
import { MICRONS } from "../../src/lib/validation/bounds.ts";
import { seriousA11yIssues } from "../support/axe.ts";
import { CarFixtures, type CopyInspection, type CopyPanel, seedCar } from "../support/car-fixture.ts";
import { CATALOGS } from "../support/catalogs.ts";
import { hydrated, QUIET, tabKey, watchBeacons } from "../support/e2e-page.ts";
import type { FixturePhoto } from "../support/fixture-photos.ts";
import { declaredPanels, islandIn } from "../support/inspection-page.ts";
import { atEachWidth, REFLOW_WIDTHS, sideways } from "../support/layout.ts";
import { LEFT_TO_RIGHT_ISOLATE, NO_BREAK_SPACE, POP_DIRECTIONAL_ISOLATE } from "../support/marks.ts";
import { expectProblems, watchProblems } from "../support/page-problems.ts";
import { settled, viewer } from "../support/photo-viewer.ts";

// FR-13's inspection section on the car page (DESIGN §5.2, §7.2.3, §8.2): the summary and the
// label, the diagram whose 13 panels open their popovers, with script and without, the tables
// that say it all again, the official report, and a car without an inspection. The island adds the
// arrow keys over one tab stop, an open popover that follows the focus, the instant switch from one
// popover to the next, a hung popover's caret on its panel's icon, the phone's room under a docked
// popover, a popover that passes under the page's header and bottom bar as the page's words do, and
// the fullscreen viewer; a page whose island fails keeps the diagram as the server gave it. A
// browser without the Popover API, which no project's is, is emulated: its script finds no support,
// and the stylesheet's rules for it apply; one without anchor positioning loses the stylesheet's
// rules for a browser with it. The drawing turns in Arabic, never mirrored, each side's panels along
// the edge its label names (TC-13-8).

const fixtures = new CarFixtures();
test.afterEach(() => fixtures.remove());

const SOUND = { chassis: "sound", engine: "sound", gearbox: "sound" } as const;

/** A copy of s01 whose inspection the test declares: every panel and item stated unless it says */
function inspectedCar(inspection: CopyInspection = {}, photos: readonly FixturePhoto[] = []): Promise<string> {
  return fixtures.copy("s01", "published", {
    photos,
    inspection: { panels: declaredPanels(), mechanical: SOUND, ...inspection },
  });
}

/** A close-up's note, which the fixture gives the close-up's panel (car-fixture.ts) */
const CHIP = { en: "Stone chip by the washer jet" };
/** The longest note a panel takes, 200 characters (DESIGN §10.3) */
const LONGEST_NOTE = {
  en:
    "Stone chips along the lower lip, from the washer jet to the fog lamp, touched up by hand in a close " +
    "match. The touch-up shows only in strong light, and the corner keeps a slight scuff, left as it was.",
};

const section = (page: Page) => page.locator("section#inspection");
const diagram = (page: Page) => section(page).locator(".diagram");
const panelButtons = (page: Page) => diagram(page).locator("button[data-panel]");
const panelButton = (page: Page, panel: PanelId) => diagram(page).locator(`button[data-panel="${panel}"]`);
const openPopovers = (page: Page) => section(page).locator(".panel-popover:popover-open");
const popoverOf = (page: Page, locale: AppLocale, panel: PanelId) =>
  page.getByRole("dialog", { name: CATALOGS[locale].enum.panel_id[panel], exact: true });
/** A panel's popover, open or closed, as a closed one is out of the accessibility tree */
const popoverElement = (page: Page, panel: PanelId) => diagram(page).locator(`.panel-popover[id$="-popover-${panel}"]`);
/** A panel's pin: its icon's plate and its reading, which its popover hangs from on a wide drawing */
const pinOf = (page: Page, panel: PanelId) => diagram(page).locator(`.diagram-pin[data-panel="${panel}"]`);

/** The centre of an element's box */
async function centreOf(element: Locator): Promise<{ x: number; y: number }> {
  const box = await element.boundingBox();
  if (box === null) throw new Error("The element has no box");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Makes the page's script find no support for a condition of CSS.supports that names what is given */
function unsupported(page: Page, named: string) {
  return page.addInitScript((feature) => {
    const supports = CSS.supports.bind(CSS) as (...condition: string[]) => boolean;
    Object.defineProperty(CSS, "supports", {
      value: (...condition: string[]) => !condition.join(" ").includes(feature) && supports(...condition),
    });
  }, named);
}

/**
 * Applies the rules the page's stylesheets keep for a browser without what the condition of their
 * @supports names, which the test's browser has, each in its cascade layer, after the rules given,
 * which take away what the browser has
 */
async function asIfWithout(page: Page, condition: RegExp, takenAway: string) {
  const rules = await page.evaluate((source) => {
    const found: string[] = [];
    const walk = (list: CSSRuleList, layer: string | null) => {
      for (const rule of list) {
        if (rule instanceof CSSSupportsRule && new RegExp(source).test(rule.conditionText)) {
          for (const { cssText } of rule.cssRules)
            found.push(layer === null ? cssText : `@layer ${layer} { ${cssText} }`);
        } else if (rule instanceof CSSLayerBlockRule) {
          walk(rule.cssRules, layer === null ? rule.name : `${layer}.${rule.name}`);
        } else if (rule instanceof CSSGroupingRule) {
          walk(rule.cssRules, layer);
        }
      }
    };
    for (const sheet of document.styleSheets) walk(sheet.cssRules, null);
    return found;
  }, condition.source);
  expect(rules.length, `the rules for a browser without ${condition.source}`).toBeGreaterThan(0);
  await page.addStyleTag({ content: [takenAway, ...rules].join("\n") });
}

/**
 * Takes away the rules the page's stylesheets keep for a browser with what the condition of their
 * @supports names, which the test's browser has, so the page is as a browser without it shows it
 */
async function withoutRulesFor(page: Page, condition: RegExp) {
  const taken = await page.evaluate((source) => {
    let count = 0;
    const walk = (owner: CSSStyleSheet | CSSGroupingRule) => {
      for (let at = owner.cssRules.length - 1; at >= 0; at -= 1) {
        const rule = owner.cssRules[at];
        if (rule instanceof CSSSupportsRule && new RegExp(source).test(rule.conditionText)) {
          owner.deleteRule(at);
          count += 1;
        } else if (rule instanceof CSSGroupingRule) {
          walk(rule);
        }
      }
    };
    for (const sheet of document.styleSheets) walk(sheet);
    return count;
  }, condition.source);
  expect(taken, `the rules for a browser with ${condition.source}`).toBeGreaterThan(0);
}

/** Scrolls the page so the bottom of the panel's pin stands the room in px over the screen's bottom */
const leave = (page: Page, panel: PanelId, room: number) =>
  pinOf(page, panel).evaluate((pin, under) => {
    const { bottom } = pin.getBoundingClientRect();
    window.scrollBy({ top: bottom - (window.innerHeight - under), behavior: "instant" });
  }, room);

/**
 * Which side of its panel's pin an open popover is on, the caret it shows, "" under the pin and
 * "above" over it, and whether the caret's middle is on the pin's, within half a pixel
 */
const aim = (popover: Locator) =>
  popover.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const panel = document.querySelector(`button[popovertarget="${element.id}"]`)?.getAttribute("data-panel");
    const pin = document.querySelector(`.diagram-pin[data-panel="${panel}"]`)?.getBoundingClientRect();
    if (pin === undefined) return null;
    // The caret's box, in the popover's padding box, stands at its left moved by its translate
    const before = getComputedStyle(element, "::before");
    const middle = parseFloat(before.left) + parseFloat(before.translate) + parseFloat(before.width) / 2;
    const caret = box.left + element.clientLeft + middle;
    return {
      side: box.top >= pin.bottom ? "under" : "over",
      caret: element.getAttribute("data-caret"),
      aimed: Math.abs(caret - (pin.left + pin.width / 2)) <= 0.5,
    };
  });

/** Which side of its panel's pin an open popover is on, and the caret it shows, wherever it points */
const placing = async (popover: Locator) => {
  const where = await aim(popover);
  return where === null ? null : { side: where.side, caret: where.caret };
};

/** Waits for the open popover's entrance to end */
const entered = (popover: Locator) =>
  popover.evaluate((element) => Promise.all(element.getAnimations().map(({ finished }) => finished)).then(() => 0));

/** The page's chrome: its header, or what holds the screen's bottom edge, as a car page's action bar */
type Chrome = "header" | "bottom";

/**
 * Where the chrome ends: the header's bottom, or the top of what holds the screen's bottom edge,
 * which the root's scroll padding keeps clear (globals.css's --page-end)
 */
const chromeEdge = (page: Page, chrome: Chrome) =>
  page.evaluate((which) => {
    if (which === "bottom") {
      return window.innerHeight - parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom);
    }
    return document.querySelector("[data-site-header]")?.getBoundingClientRect().bottom ?? NaN;
  }, chrome);

/** Scrolls the page so the open popover runs 20 px past the chrome's edge, under the chrome */
const straddle = (popover: Locator, chrome: Chrome, edge: number) =>
  popover.evaluate(
    (element, [which, at]) => {
      const { top, bottom } = element.getBoundingClientRect();
      window.scrollBy({ top: which === "header" ? top - (at - 20) : bottom - (at + 20), behavior: "instant" });
    },
    [chrome, edge] as const,
  );

/** What's on top at the open popover's middle, 4 px inside the chrome's edge and 4 px outside it */
const topmost = (popover: Locator, chrome: Chrome, edge: number) =>
  popover.evaluate(
    (element, [which, at]) => {
      const { left, right } = element.getBoundingClientRect();
      const inside = which === "header" ? -4 : 4;
      return [at + inside, at - inside].map((y) => {
        const found = document.elementFromPoint((left + right) / 2, y);
        if (found?.closest("[data-site-header]")) return "header";
        if (found?.closest("[data-action-bar]")) return "bar";
        return found !== null && element.contains(found) ? "popover" : "page";
      });
    },
    [chrome, edge] as const,
  );

/**
 * Closes the open popover as a press does, which lets it fade, and says whether it fades, as it does
 * where the browser can keep it on top as it fades, whether the browser keeps it there, and how far
 * its box moves as the fade starts
 */
const closeAsAPress = (popover: Locator) =>
  popover.evaluate((element: HTMLElement) => {
    const open = element.getBoundingClientRect();
    element.hidePopover();
    // The fade's first frame, held
    const fades = element.getAnimations();
    for (const fade of fades) {
      fade.pause();
      fade.currentTime = 0;
    }
    const box = element.getBoundingClientRect();
    // Still in the top layer, over all the page, as its overlay says
    const kept = getComputedStyle(element).getPropertyValue("overlay") === "auto";
    const sides = ["x", "y", "width", "height"] as const;
    const moved = fades.length === 0 ? 0 : Math.max(...sides.map((side) => Math.abs(box[side] - open[side])));
    for (const fade of fades) fade.finish();
    return { onTop: CSS.supports("overlay", "auto"), fades: fades.length > 0, kept, moved: Math.round(moved) };
  });

/** Opens the car's page in the language, once it has hydrated */
async function openCar(page: Page, slug: string, locale: AppLocale = "en") {
  await page.goto(`/${locale}/cars/${slug}`);
  await hydrated(page, locale);
}

/**
 * How the inspection's two tables set their words: the lines each panel's name, state and band take,
 * and each mechanical item's name, one box a line, whether each band sits beside its figures, about
 * their middle, how far each table's frame scrolls sideways, and how far its box, round the frame and
 * its fade, falls short of its column, in whole pixels
 */
async function tablesOf(page: Page, locale: AppLocale) {
  const captions = { panels: CATALOGS[locale].inspection.panels, items: CATALOGS[locale].inspection.mechanical };
  for (const name of Object.values(captions)) await page.getByRole("table", { name }).scrollIntoViewIfNeeded();
  return section(page).evaluate((element, { panels, items }) => {
    const linesOf = (node: Node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return range.getClientRects().length;
    };
    const tableOf = (caption: string) =>
      [...element.querySelectorAll("table")].find((table) => table.caption?.textContent === caption);
    const cellsOf = (table: HTMLTableElement | undefined, selector: string) => [
      ...(table?.querySelectorAll(selector) ?? []),
    ];
    const sidewaysOf = (table: HTMLTableElement | undefined) => {
      const frame = table?.closest('[role="region"]') ?? null;
      return frame === null ? NaN : frame.scrollWidth - frame.clientWidth;
    };
    const shortOf = (table: HTMLTableElement | undefined) => {
      const box = table?.closest('[role="region"]')?.parentElement;
      const column = box?.parentElement;
      return box && column ? column.clientWidth - box.clientWidth : NaN;
    };
    const [panelTable, itemTable] = [tableOf(panels), tableOf(items)];
    // A reading: its figures, then its band
    const readings = cellsOf(panelTable, "tbody td:nth-of-type(2) > span").map((reading) => {
      const figures = reading.firstElementChild?.getBoundingClientRect();
      const band = reading.lastElementChild;
      const box = band?.getBoundingClientRect();
      const middle = box === undefined ? NaN : (box.top + box.bottom) / 2;
      return {
        lines: band === null ? 0 : linesOf(band),
        beside: figures !== undefined && middle > figures.top && middle < figures.bottom,
      };
    });
    return {
      names: cellsOf(panelTable, "tbody th").map(linesOf),
      states: cellsOf(panelTable, "tbody td:first-of-type > span > span").map(linesOf),
      bands: readings.map(({ lines }) => lines),
      beside: readings.map(({ beside }) => beside),
      items: cellsOf(itemTable, "tbody th").map(linesOf),
      sideways: [sidewaysOf(panelTable), sidewaysOf(itemTable)],
      short: [shortOf(panelTable), shortOf(itemTable)],
    };
  }, captions);
}

test("shows a repainted hood's state on the drawing, and its popover says its band (TC-13-2)", async ({ page }) => {
  const slug = await inspectedCar({ panels: declaredPanels({ hood: { state: "repainted", microns: 240 } }) });
  await openCar(page, slug);
  const { en } = CATALOGS;
  await expect(section(page).getByText(en.card.inspected, { exact: true })).toBeVisible();
  await expect(
    section(page).getByText(`1${NO_BREAK_SPACE}panel repainted. Chassis, engine and gearbox sound.`, { exact: true }),
  ).toBeVisible();
  const hood = panelButton(page, "hood");
  await expect(hood).toHaveAccessibleName(`Hood: Repainted, 240${NO_BREAK_SPACE}microns`);
  // The drawing paints the hood in the hatch, and its plate shows the repainted icon
  const paint = diagram(page).locator('path[data-panel-id="hood"]');
  await expect(paint).toHaveAttribute("data-state", "repainted");
  expect(await paint.evaluate((path) => getComputedStyle(path).fill)).toMatch(/^url\(/);
  await expect(diagram(page).locator('.diagram-pin[data-panel="hood"] use')).toHaveAttribute(
    "href",
    /-glyph-repainted$/,
  );
  await hood.click();
  const popover = popoverOf(page, "en", "hood");
  await expect(popover).toBeVisible();
  await expect(popover).toContainText(en.inspection.band.refinish);
  await expect(popover).toContainText(`240${NO_BREAK_SPACE}µm`);
});

for (const locale of ["ar", "en"] as const) {
  test(`sets the ruler's figures below its mark's reach, so a reading by a band's end covers none, in ${locale} (FR-13.8)`, async ({
    page,
  }) => {
    const slug = await inspectedCar({ panels: declaredPanels({ hood: { state: "repainted", microns: 240 } }) });
    await openCar(page, slug, locale);
    await islandIn(page);
    // The keyboard opens it at once, so its parts are where they stay
    await panelButton(page, "hood").focus();
    await page.keyboard.press("Enter");
    const ruler = popoverOf(page, locale, "hood").locator('div[aria-hidden="true"]');
    const { figures, mark } = await ruler.evaluate((element) => ({
      figures: [...element.querySelectorAll("bdi")].map((figure) => figure.parentElement?.getBoundingClientRect().top),
      // The mark at the reading is the ruler's last part
      mark: element.lastElementChild?.getBoundingClientRect().bottom,
    }));
    expect(figures).toHaveLength(2);
    for (const top of figures) expect(top).toBeGreaterThanOrEqual(mark ?? NaN);
  });
}

test("labels an inspection with a door not inspected Partial, and says Inspected nowhere (TC-13-3)", async ({
  page,
}) => {
  const slug = await inspectedCar({ panels: declaredPanels({ door_rear_left: { state: "unknown" } }) });
  await openCar(page, slug);
  const { inspection, card } = CATALOGS.en;
  await expect(section(page).getByText(card.partial, { exact: true })).toBeVisible();
  await expect(page.getByText(card.inspected, { exact: true })).toHaveCount(0);
  // The stage's teaser says the summary with its prefix, as the label isn't beside it there
  await expect(
    page.getByText(`${inspection.summary.partialPrefix} Chassis, engine and gearbox sound.`, { exact: true }),
  ).toBeVisible();
});

test.describe("the diagram and its tables (TC-13-5)", () => {
  for (const locale of ["ar", "en"] as const) {
    test(`tables every panel and item, and the panels answer the keyboard as one group, in ${locale}`, async ({
      page,
      browserName,
    }) => {
      const slug = await inspectedCar({ panels: declaredPanels({ hood: { state: "repainted", microns: 240 } }) });
      await openCar(page, slug, locale);
      const words = CATALOGS[locale];
      const table = page.getByRole("table", { name: words.inspection.panels });
      await expect(table).toBeVisible();
      await expect(table.getByRole("rowheader")).toHaveText(LANDING_ORDER.map((panel) => words.enum.panel_id[panel]));
      // The mechanical table's head and its three items
      await expect(page.getByRole("table", { name: words.inspection.mechanical }).getByRole("row")).toHaveCount(4);
      await islandIn(page);
      const group = page.getByRole("group", { name: words.inspection.diagram });
      await panelButton(page, "front_bumper").focus();
      // The arrow toward the car's rear moves on: Right in English, Left in Arabic (DESIGN §8.2)
      const onward = locale === "ar" ? "ArrowLeft" : "ArrowRight";
      const back = locale === "ar" ? "ArrowRight" : "ArrowLeft";
      await page.keyboard.press(onward);
      await expect(panelButton(page, "hood")).toBeFocused();
      await page.keyboard.press("End");
      await expect(panelButton(page, "rear_bumper")).toBeFocused();
      await page.keyboard.press("Home");
      await expect(panelButton(page, "front_bumper")).toBeFocused();
      // It stops at the ends
      await page.keyboard.press(back);
      await expect(panelButton(page, "front_bumper")).toBeFocused();
      await page.keyboard.press(onward);
      // Enter opens the hood's popover
      await page.keyboard.press("Enter");
      const hood = popoverOf(page, locale, "hood");
      await expect(hood).toBeVisible();
      await expect(hood).toContainText(words.inspection.band.refinish);
      // An open popover follows the focus, so it never hides the panel in focus (WCAG 2.4.11)
      await page.keyboard.press(onward);
      await expect(panelButton(page, "fender_front_left")).toBeFocused();
      const fender = popoverOf(page, locale, "fender_front_left");
      await expect(fender).toBeVisible();
      await expect(hood).toBeHidden();
      // Tab goes on into the open popover, which stays open, and Escape there closes it and gives
      // the focus back to its panel
      await page.keyboard.press(tabKey(browserName));
      await expect(fender.getByRole("button", { name: words.common.close })).toBeFocused();
      await expect(fender).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(openPopovers(page)).toHaveCount(0);
      await expect(panelButton(page, "fender_front_left")).toBeFocused();
      // Tab leaves the group from the panel in focus, past the other twelve, and Shift+Tab comes
      // back to that panel
      await page.keyboard.press(tabKey(browserName));
      await expect(group.locator(":focus")).toHaveCount(0);
      await page.keyboard.press(`Shift+${tabKey(browserName)}`);
      await expect(panelButton(page, "fender_front_left")).toBeFocused();
    });
  }

  test.describe("without script", () => {
    test.use({ javaScriptEnabled: false });

    test("makes each panel a tab stop of its own that opens its popover", async ({ page, browserName }) => {
      const slug = await inspectedCar();
      await page.goto(`/en/cars/${slug}`);
      await expect(panelButtons(page)).toHaveCount(13);
      await panelButton(page, "front_bumper").focus();
      await page.keyboard.press(tabKey(browserName));
      await expect(panelButton(page, "hood")).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(popoverOf(page, "en", "hood")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(openPopovers(page)).toHaveCount(0);
      await panelButton(page, "roof").click();
      await expect(popoverOf(page, "en", "roof")).toBeVisible();
    });
  });
});

test("names an electric car's engine its motor in the table, chips and summary, in both languages (TC-13-7)", async ({
  page,
}) => {
  const { slug } = await seedCar("s12");
  for (const locale of ["ar", "en"] as const) {
    await openCar(page, slug, locale);
    const { inspection, enum: names } = CATALOGS[locale];
    const { chassis, engine, gearbox, motor } = inspection.item;
    const table = page.getByRole("table", { name: inspection.mechanical });
    await expect(table.getByRole("rowheader")).toHaveText([chassis, motor, gearbox]);
    const chips = page.getByRole("list", { name: inspection.mechanical }).getByRole("listitem");
    await expect(chips.nth(1)).toHaveText(`${motor}: ${names.mech_state.sound}`);
    await expect(section(page).getByText(inspection.allSoundEv)).toBeVisible();
    await expect(section(page).getByText(engine, { exact: true })).toHaveCount(0);
  }
});

test.describe("the drawing's direction (TC-13-8)", () => {
  for (const locale of ["ar", "en"] as const) {
    test(`puts the front at the inline start and each side's panels on its labelled edge, in ${locale}`, async ({
      page,
    }) => {
      await openCar(page, (await seedCar("s01")).slug, locale);
      await diagram(page).scrollIntoViewIfNeeded();
      const front = await centreOf(panelButton(page, "front_bumper"));
      const rear = await centreOf(panelButton(page, "rear_bumper"));
      // The front on the left in English and on the right in Arabic
      expect(locale === "ar" ? front.x > rear.x : front.x < rear.x).toBe(true);
      const { side } = CATALOGS[locale].inspection;
      const left = await centreOf(diagram(page).getByText(side.left, { exact: true }));
      const right = await centreOf(diagram(page).getByText(side.right, { exact: true }));
      for (const panel of ["fender_front_left", "door_front_left", "door_rear_left", "quarter_rear_left"] as const) {
        const { y } = await centreOf(panelButton(page, panel));
        expect(Math.abs(y - left.y), panel).toBeLessThan(Math.abs(y - right.y));
      }
      for (const panel of [
        "fender_front_right",
        "door_front_right",
        "door_rear_right",
        "quarter_rear_right",
      ] as const) {
        const { y } = await centreOf(panelButton(page, panel));
        expect(Math.abs(y - right.y), panel).toBeLessThan(Math.abs(y - left.y));
      }
      // Turned, never mirrored: no transform in the diagram, nor scale, flips one axis alone
      const mirrored = await diagram(page).evaluate(
        (root) =>
          [root, ...root.querySelectorAll("*")].filter((element) => {
            const { transform, scale } = getComputedStyle(element);
            const [x = 1, y = x] = scale === "none" ? [] : scale.split(" ").map(Number);
            const { a, b, c, d } = new DOMMatrix(transform === "none" ? undefined : transform).scale(x, y);
            return a * d - b * c < 0;
          }).length,
      );
      expect(mirrored).toBe(0);
    });
  }
});

test.describe("the readings on a wide drawing (DESIGN §3.7)", () => {
  test.skip(({ isMobile }) => isMobile, "the desktop projects set the drawing's width");

  /**
   * What each reading on the drawing meets: another panel's plate or reading, or the drawing's edge,
   * where boxes share more than half a pixel, as each browser rounds its own way; and a reading whose
   * figures wrap, its box two lines of its type high
   */
  const clashes = (page: Page) =>
    diagram(page).evaluate((root) => {
      const edge = root.querySelector(".diagram-drawing")?.getBoundingClientRect();
      if (edge === undefined) return ["no drawing"];
      const parts = [...root.querySelectorAll(".diagram-plate, .diagram-reading")].map((part) => ({
        panel: part.closest("[data-panel]")?.getAttribute("data-panel") ?? "",
        reading: part.classList.contains("diagram-reading"),
        box: part.getBoundingClientRect(),
        wraps: part.getBoundingClientRect().height >= 2 * parseFloat(getComputedStyle(part).fontSize),
      }));
      const meet = (a: DOMRect, b: DOMRect) =>
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
      return parts.flatMap(({ panel, reading, box, wraps }) => {
        if (!reading) return [];
        const off =
          box.left < edge.left - 0.5 ||
          box.right > edge.right + 0.5 ||
          box.top < edge.top - 0.5 ||
          box.bottom > edge.bottom + 0.5;
        return [
          ...(box.width === 0 ? [`${panel}'s reading is hidden`] : []),
          ...(off ? [`${panel}'s reading leaves the drawing`] : []),
          ...(wraps ? [`${panel}'s reading wraps`] : []),
          ...parts
            .filter((other) => other.panel !== panel && meet(box, other.box))
            .map((other) => `${panel}'s reading meets ${other.panel}'s ${other.reading ? "reading" : "plate"}`),
        ];
      });
    });

  for (const locale of ["ar", "en"] as const) {
    test(`keeps every reading clear of the others' plates and readings, and on the drawing, on each body at 560 and 720 px, in ${locale}`, async ({
      page,
    }) => {
      // The widest reading there is, four figures (VR-12), on every panel
      const widest = { state: "repainted", microns: MICRONS.max } as const;
      const panels = declaredPanels(Object.fromEntries(PANEL_IDS.map((panel) => [panel, widest])));
      for (const bodyType of Object.keys(DRAWINGS) as BodyType[]) {
        const slug = await fixtures.copy("s01", "published", {
          changes: { bodyType },
          inspection: { panels, mechanical: SOUND },
        });
        await openCar(page, slug, locale);
        // The narrowest drawing that shows the readings, where they stand closest, and the widest, as
        // a column of one screen or another gives it
        for (const width of [560, 720]) {
          await page.addStyleTag({ content: `.diagram { width: ${width}px; }` });
          expect(await diagram(page).evaluate((element) => element.getBoundingClientRect().width)).toBeCloseTo(
            width,
            0,
          );
          expect(await clashes(page), `the ${bodyType} at ${width} px`).toStrictEqual([]);
        }
      }
    });
  }
});

test.describe("what the report weighs (DESIGN §3.7, §5.2)", () => {
  test.skip(({ isMobile }) => isMobile, "the desktop projects show the plates' readings");

  /** A colour as the page resolves the custom property, where the section is */
  const colourOf = (page: Page, token: string) =>
    section(page).evaluate((root, name) => {
      const probe = document.createElement("span");
      probe.style.color = `var(${name})`;
      root.append(probe);
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    }, token);

  /**
   * A car whose hood is repainted past the factory band, every other panel original in it, with
   * an item in each mechanical state
   */
  const weighed = () =>
    inspectedCar({
      panels: declaredPanels({ hood: { state: "repainted", microns: 240 } }),
      mechanical: { chassis: "sound", engine: "notes", gearbox: "issue" },
    });

  const plate = (page: Page, panel: PanelId) =>
    diagram(page).locator(`.diagram-pin[data-panel="${panel}"] > .diagram-plate`);

  test("mutes original paint's plates, so the findings' stand out (DESIGN §3.7)", async ({ page }) => {
    await openCar(page, await weighed());
    await expect(plate(page, "roof")).toHaveCSS("color", await colourOf(page, "--muted"));
    await expect(plate(page, "hood")).toHaveCSS("color", await colourOf(page, "--warn"));
  });

  test("mutes a reading in the factory band, and sets one past it in ink (DESIGN §3.7)", async ({ page }) => {
    await openCar(page, await weighed());
    const reading = (panel: PanelId) => diagram(page).locator(`.diagram-pin[data-panel="${panel}"] > .diagram-reading`);
    await expect(reading("roof")).toHaveText("120");
    await expect(reading("hood")).toHaveText("240");
    await expect(reading("roof")).toHaveCSS("color", await colourOf(page, "--muted"));
    await expect(reading("hood")).toHaveCSS("color", await colourOf(page, "--ink"));
  });

  test("rings a mechanical finding's chip in its state's colour, and no sound item's (DESIGN §5.2)", async ({
    page,
  }) => {
    await openCar(page, await weighed());
    const chips = section(page).getByRole("list", { name: CATALOGS.en.inspection.mechanical }).getByRole("listitem");
    const ring = (at: number) =>
      chips.nth(at).evaluate((chip) => {
        const { borderTopStyle, borderTopColor } = getComputedStyle(chip);
        return { style: borderTopStyle, colour: borderTopColor };
      });
    expect(await ring(0)).toStrictEqual({ style: "solid", colour: "rgba(0, 0, 0, 0)" });
    expect(await ring(1)).toStrictEqual({ style: "solid", colour: await colourOf(page, "--warn") });
    expect(await ring(2)).toStrictEqual({ style: "solid", colour: await colourOf(page, "--fail") });
    // Every chip the ring's width, so they all stand the same size
    const heights = await chips.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height));
    expect(new Set(heights).size).toBe(1);
  });

  test("names the readings' unit once, at the end of the upper side label's line, on a drawing from 560 px (DESIGN §3.7)", async ({
    page,
  }) => {
    await openCar(page, await weighed());
    const { diagramUnit, side } = CATALOGS.en.inspection;
    const unit = diagram(page).getByText(diagramUnit, { exact: true });
    await expect(unit).toBeVisible();
    const [named, label, drawing] = await Promise.all(
      [unit, diagram(page).getByText(side.right, { exact: true }), diagram(page).locator(".diagram-drawing")].map(
        (part) => part.boundingBox(),
      ),
    );
    // On the label's line, its end at the drawing's, on the right in English
    expect((named?.y ?? NaN) + (named?.height ?? NaN)).toBeCloseTo((label?.y ?? NaN) + (label?.height ?? NaN), 0);
    expect((named?.x ?? NaN) + (named?.width ?? NaN)).toBeCloseTo((drawing?.x ?? NaN) + (drawing?.width ?? NaN), 0);
    // A narrower drawing carries no readings, so no unit
    await page.setViewportSize({ width: 400, height: 900 });
    await expect(unit).toBeHidden();
  });
});

test.describe("the official report (FR-13.4)", () => {
  test("opens a PDF in a new tab, under its test centre", async ({ page }) => {
    const slug = await inspectedCar({ report: "pdf", testCenterName: "Amman Auto Check" });
    await openCar(page, slug);
    const link = section(page).getByRole("link", { name: CATALOGS.en.inspection.viewReport });
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("href", /report\.pdf$/);
    // A name the dealer typed, each script's part in an isolate (DESIGN §10.3)
    const centre = `${LEFT_TO_RIGHT_ISOLATE}Amman Auto Check${POP_DIRECTIONAL_ISOLATE}`;
    await expect(section(page).getByText(centre, { exact: true })).toBeVisible();
  });

  test("opens an image in the fullscreen viewer, and gives the focus back to its link", async ({ page }) => {
    const slug = await inspectedCar({ report: "image" });
    await openCar(page, slug);
    await islandIn(page);
    const link = section(page).getByRole("link", { name: CATALOGS.en.inspection.viewReport });
    await link.focus();
    await page.keyboard.press("Enter");
    await settled(page);
    await expect(viewer(page).getByRole("img", { name: CATALOGS.en.inspection.title })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(viewer(page)).toBeHidden();
    await expect(link).toBeFocused();
  });

  test("says the report is unavailable where its image's file fails in the viewer, and counts it once", async ({
    page,
  }) => {
    await page.route(/\/report-sheet\.webp/, (route) => route.fulfill({ status: 404 }));
    const beacons = watchBeacons(page, "client_error");
    const slug = await inspectedCar({ report: "image" });
    await openCar(page, slug);
    await islandIn(page);
    const { inspection } = CATALOGS.en;
    await section(page).getByRole("link", { name: inspection.viewReport }).click();
    await settled(page);
    await expect(viewer(page).getByText(inspection.reportUnavailable, { exact: true })).toBeVisible();
    await expect(viewer(page).getByRole("img")).toHaveCount(0);
    const error = { e: "client_error", l: "en", r: "/[locale]/cars/[slug]", x: "REPORT" };
    await expect.poll(beacons).toStrictEqual([error]);
    await page.waitForTimeout(QUIET);
    expect(beacons()).toStrictEqual([error]);
  });
});

test("opens a panel's close-up in the viewer, from a key and a press, and gives the focus back to the panel (FR-13.8)", async ({
  page,
  browserName,
}) => {
  // The fixture gives its first close-up to the first panel, the front bumper, which keeps it
  const slug = await inspectedCar({ panels: declaredPanels({ front_bumper: { state: "touch_up", microns: 200 } }) }, [
    { group: "exterior" },
    { group: "imperfection", note: CHIP },
  ]);
  await openCar(page, slug);
  await islandIn(page);
  await panelButton(page, "front_bumper").focus();
  await page.keyboard.press("Enter");
  const popover = popoverOf(page, "en", "front_bumper");
  await expect(popover).toContainText(CHIP.en);
  // Tab goes past the popover's close button to the close-up, and Enter opens it
  await page.keyboard.press(tabKey(browserName));
  await page.keyboard.press(tabKey(browserName));
  await expect(popover.getByRole("link")).toBeFocused();
  await page.keyboard.press("Enter");
  await settled(page);
  await expect(openPopovers(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(viewer(page)).toBeHidden();
  await expect(panelButton(page, "front_bumper")).toBeFocused();
  // A press closes the popover as the viewer opens too, where Safari, which focuses no link it
  // presses, takes no focus out of the diagram for the island to follow
  await panelButton(page, "front_bumper").click();
  await popover.getByRole("link").click();
  await settled(page);
  await expect(openPopovers(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(viewer(page)).toBeHidden();
  await expect(panelButton(page, "front_bumper")).toBeFocused();
});

test("keeps a popover open as its words are pressed, and closes it at a press outside", async ({ page }) => {
  const slug = await inspectedCar({ panels: declaredPanels({ hood: { state: "repainted", microns: 240 } }) });
  await openCar(page, slug);
  await islandIn(page);
  // The focus is on the panel as the press comes. Words take no focus, so the press gives it to the
  // page's main, around the drawing, as a press on a close-up does in Safari, which focuses no link
  await panelButton(page, "hood").focus();
  await page.keyboard.press("Enter");
  const popover = popoverOf(page, "en", "hood");
  await popover.getByRole("heading", { name: CATALOGS.en.enum.panel_id.hood }).click();
  await expect(openPopovers(page)).toHaveCount(1);
  await section(page).getByRole("heading", { level: 2 }).click();
  await expect(openPopovers(page)).toHaveCount(0);
});

test("shows a popover at once in another's place, and fades one a press closes, though the keyboard opened it", async ({
  page,
}) => {
  const slug = await inspectedCar();
  await openCar(page, slug);
  await islandIn(page);
  // A press opens the front bumper's popover as it fades in; a press on the rear bumper, at the
  // drawing's other end, shows its popover in the place of the first, both at once (DESIGN §5.2)
  await panelButton(page, "front_bumper").click();
  const front = popoverOf(page, "en", "front_bumper");
  await expect(front).toBeVisible();
  await expect(front).not.toHaveAttribute("data-instant");
  await panelButton(page, "rear_bumper").click();
  const rear = popoverOf(page, "en", "rear_bumper");
  await expect(rear).toBeVisible();
  await expect(rear).toHaveAttribute("data-instant", "");
  await expect(front).toBeHidden();
  await expect(popoverElement(page, "front_bumper")).toHaveAttribute("data-instant", "");
  await page.keyboard.press("Escape");
  await expect(openPopovers(page)).toHaveCount(0);
  // The keyboard opens the hood's at once, and a press outside lets it fade (DESIGN §4.2)
  await panelButton(page, "hood").focus();
  await page.keyboard.press("Enter");
  const hood = popoverOf(page, "en", "hood");
  await expect(hood).toHaveAttribute("data-instant", "");
  await section(page).getByRole("heading", { level: 2 }).click();
  await expect(hood).toBeHidden();
  await expect(popoverElement(page, "hood")).not.toHaveAttribute("data-instant");
});

test("says a car's inspection isn't published yet, with no diagram and no teaser (FR-13.6, DESIGN §10.3)", async ({
  page,
}) => {
  const { slug } = await seedCar("s23");
  for (const locale of ["ar", "en"] as const) {
    await openCar(page, slug, locale);
    const words = CATALOGS[locale];
    await expect(section(page).getByRole("heading", { level: 2 })).toHaveText(words.inspection.title);
    await expect(section(page).getByText(words.inspection.notPublished, { exact: true })).toBeVisible();
    await expect(diagram(page)).toHaveCount(0);
    await expect(page.getByRole("link", { name: words.home.seeInspection })).toHaveCount(0);
  }
});

test("leads the summary with everything replaced and the engine's issue, hiding nothing (DESIGN §10.3)", async ({
  page,
}) => {
  const replaced = Object.fromEntries(PANEL_IDS.map((panel) => [panel, { state: "replaced" }])) as Record<
    PanelId,
    CopyPanel
  >;
  const slug = await inspectedCar({ panels: replaced, mechanical: { ...SOUND, engine: "issue" } });
  await openCar(page, slug);
  await expect(
    section(page).getByText(`13${NO_BREAK_SPACE}panels replaced. Engine: issue. Chassis and gearbox sound.`, {
      exact: true,
    }),
  ).toBeVisible();
});

test("links the stage's teaser to the report", async ({ page }) => {
  const slug = await inspectedCar({ panels: declaredPanels({ trunk: { state: "touch_up" } }) });
  await openCar(page, slug);
  const teaser = page.getByRole("link", { name: CATALOGS.en.home.seeInspection });
  await expect(teaser).toHaveAttribute("href", "#inspection");
  await teaser.click();
  await expect(page).toHaveURL(/#inspection$/);
  await expect(section(page).getByRole("heading", { level: 2 })).toBeInViewport();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 360, height: 780 } });

  /** Where the drawing ends, the open popover starts and ends, and the key starts, in the page */
  const layout = (page: Page) =>
    section(page).evaluate((root) => {
      const top = (element: Element | null) => (element?.getBoundingClientRect().top ?? NaN) + window.scrollY;
      const bottom = (element: Element | null) => (element?.getBoundingClientRect().bottom ?? NaN) + window.scrollY;
      const popover = root.querySelector(".panel-popover:popover-open");
      return {
        drawing: bottom(root.querySelector(".diagram")),
        popover: { top: top(popover), bottom: bottom(popover) },
        key: top(root.querySelector('ul[aria-hidden="true"]')),
      };
    });

  test("docks a panel's popover under the drawing, clear of every panel, and moves what follows down", async ({
    page,
  }) => {
    const slug = await inspectedCar({ panels: declaredPanels({ roof: { state: "repainted", microns: 260 } }) });
    await openCar(page, slug);
    await islandIn(page);
    const before = await layout(page);
    await panelButton(page, "roof").click();
    await expect(openPopovers(page)).toHaveCount(1);
    await expect
      .poll(async () => {
        const { drawing, popover, key } = await layout(page);
        return popover.top >= drawing && key >= popover.bottom;
      })
      .toBe(true);
    // At the drawing's width, edge to edge, once its entrance has grown it (DESIGN §5.2)
    const edges = await section(page).evaluate(async (root) => {
      const shown = root.querySelector(".panel-popover:popover-open");
      await Promise.all(shown?.getAnimations().map(({ finished }) => finished) ?? []);
      const [drawing, popover] = [root.querySelector(".diagram"), shown].map((part) => part?.getBoundingClientRect());
      return [(popover?.left ?? NaN) - (drawing?.left ?? NaN), (popover?.right ?? NaN) - (drawing?.right ?? NaN)];
    });
    for (const edge of edges) expect(edge).toBeCloseTo(0, 0);
    await page.keyboard.press("Escape");
    await expect.poll(async () => (await layout(page)).key).toBeCloseTo(before.key, 0);
  });

  test("brings a docked popover into view as it opens, under a drawing low on the screen (DESIGN §5.2)", async ({
    page,
  }) => {
    const slug = await inspectedCar({ panels: declaredPanels({ roof: { state: "repainted", microns: 260 } }) });
    await openCar(page, slug);
    await islandIn(page);
    // The drawing's bottom at the screen's, so its popover opens past the screen's edge
    await diagram(page).evaluate((element) => {
      const { bottom } = element.getBoundingClientRect();
      window.scrollBy({ top: bottom - window.innerHeight, behavior: "instant" });
    });
    await panelButton(page, "roof").click();
    const popover = popoverOf(page, "en", "roof");
    await expect(popover).toBeVisible();
    await expect
      .poll(() => popover.evaluate((element) => element.getBoundingClientRect().bottom - window.innerHeight))
      .toBeLessThanOrEqual(0.5);
  });

  for (const locale of ["ar", "en"] as const) {
    test(`fades the panel table's frame at its end while it scrolls on, and clears the table's end at the end of its scroll, in ${locale}`, async ({
      page,
    }) => {
      const slug = await inspectedCar(
        { panels: declaredPanels({ front_bumper: { state: "touch_up", microns: 210 } }) },
        [{ group: "exterior" }, { group: "imperfection", note: CHIP }],
      );
      await openCar(page, slug, locale);
      const frame = page.getByRole("region", { name: CATALOGS[locale].inspection.panels });
      await frame.scrollIntoViewIfNeeded();
      // Along the line from the frame's start, from the left in English and the right in Arabic: how
      // far the fade's end is from the frame's, and how far the table's end is short of the fade
      const fade = () =>
        frame.evaluate((element) => {
          const shade = element.parentElement?.querySelector(":scope > .scroll-fade");
          const table = element.querySelector("table");
          if (shade === undefined || shade === null || table === null) return null;
          const rtl = getComputedStyle(element).direction === "rtl";
          const [box, over, held] = [element, shade, table].map((part) => part.getBoundingClientRect());
          if (box === undefined || over === undefined || held === undefined) return null;
          return {
            scrolls: element.scrollWidth - element.clientWidth,
            end: Math.round(rtl ? box.left - over.left : over.right - box.right),
            width: over.width,
            height: Math.round(over.height - box.height),
            paint: getComputedStyle(shade).backgroundImage,
            clear: rtl ? held.left - over.right : over.left - held.right,
          };
        });
      const before = await fade();
      expect(before?.scrolls).toBeGreaterThan(0);
      expect(before).toMatchObject({ end: 0, height: 0, paint: expect.stringMatching(/gradient/) });
      expect(before?.width).toBeGreaterThanOrEqual(16);
      // The table runs on under the fade, and at the end of its scroll it stops short of it
      expect(before?.clear).toBeLessThan(0);
      await frame.evaluate((element) => {
        element.scrollLeft = getComputedStyle(element).direction === "rtl" ? -element.scrollWidth : element.scrollWidth;
      });
      expect((await fade())?.clear).toBeGreaterThanOrEqual(-0.5);
    });

    test(`steps the panel table's fade aside while a control in it has the keyboard's focus, and keeps the control clear of the fade's room, in ${locale} (DESIGN §7.2.3)`, async ({
      page,
      browserName,
    }) => {
      const slug = await inspectedCar(
        { panels: declaredPanels({ front_bumper: { state: "touch_up", microns: 210 } }) },
        [{ group: "exterior" }, { group: "imperfection", note: CHIP }],
      );
      await openCar(page, slug, locale);
      const frame = page.getByRole("region", { name: CATALOGS[locale].inspection.panels });
      const closeup = frame.getByRole("link");
      const shade = section(page).locator(".scroll-fade").first();
      await frame.scrollIntoViewIfNeeded();
      /** How far along the line the close-up's end runs past the fade's start, from the frame's start */
      const under = () =>
        frame.evaluate((element) => {
          const rtl = getComputedStyle(element).direction === "rtl";
          const link = element.querySelector("a")?.getBoundingClientRect();
          const over = element.parentElement?.querySelector(":scope > .scroll-fade")?.getBoundingClientRect();
          if (link === undefined || over === undefined) return NaN;
          return rtl ? over.right - link.left : link.right - over.left;
        });
      // The close-up's end under the fade, inside the frame, where a focus scrolls nothing
      await frame.evaluate((element) => {
        const rtl = getComputedStyle(element).direction === "rtl";
        const box = element.getBoundingClientRect();
        const link = element.querySelector("a")?.getBoundingClientRect();
        if (link === undefined) return;
        element.scrollBy({
          left: rtl ? link.left - (box.left + 8) : link.right - (box.right - 8),
          behavior: "instant",
        });
      });
      expect(await under()).toBeGreaterThan(0);
      await frame.focus();
      await page.keyboard.press(tabKey(browserName));
      await expect(closeup).toBeFocused();
      await expect(shade).toHaveCSS("opacity", "0");
      // The focus back on the frame, the fade comes back
      await page.keyboard.press(`Shift+${tabKey(browserName)}`);
      await expect(frame).toBeFocused();
      await expect(shade).toHaveCSS("opacity", "1");
      // From the frame's start, the focus brings the close-up into view clear of the fade's room
      await frame.evaluate((element) => {
        element.scrollLeft = 0;
      });
      await page.keyboard.press(tabKey(browserName));
      await expect(closeup).toBeFocused();
      expect(await under()).toBeLessThanOrEqual(0.5);
    });
  }

  test("passes a docked popover under the header and the action bar as the page scrolls, as the page's words do (DESIGN §8.4)", async ({
    page,
  }) => {
    const slug = await inspectedCar({ panels: declaredPanels({ roof: { state: "repainted", microns: 260 } }) });
    await openCar(page, slug);
    await islandIn(page);
    await panelButton(page, "roof").click();
    const popover = popoverOf(page, "en", "roof");
    await expect(popover).toBeVisible();
    await entered(popover);
    for (const [chrome, over] of [
      ["header", "header"],
      ["bottom", "bar"],
    ] as const) {
      const edge = await chromeEdge(page, chrome);
      await straddle(popover, chrome, edge);
      await expect.poll(() => topmost(popover, chrome, edge), `under the ${chrome}`).toStrictEqual([over, "popover"]);
    }
  });

  test("fades a docked popover a press closes in its place, or closes it at once where the browser can't keep it on top as it fades (DESIGN §5.2)", async ({
    page,
  }) => {
    const slug = await inspectedCar({ panels: declaredPanels({ roof: { state: "repainted", microns: 260 } }) });
    await openCar(page, slug);
    await islandIn(page);
    await panelButton(page, "roof").click();
    const popover = popoverOf(page, "en", "roof");
    await expect(popover).toBeVisible();
    await entered(popover);
    const { onTop, ...closing } = await closeAsAPress(popover);
    expect(closing).toStrictEqual({ fades: onTop, kept: onTop, moved: 0 });
  });
});

test.describe("on a laptop's screen", () => {
  test.skip(({ isMobile }) => isMobile, "the desktop projects set the screen's size");
  // A popover's box is its own at once, with no entrance growing it
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });

  for (const locale of ["ar", "en"] as const) {
    test(`shows a panel's popover whole, hung under its panel's icon and reading or over the icon, clear of the header, whether its pin is low on the screen or high on it, in ${locale} (DESIGN §5.2)`, async ({
      page,
    }) => {
      const slug = await inspectedCar(
        { panels: declaredPanels({ front_bumper: { state: "touch_up", microns: 210 } }) },
        [{ group: "exterior" }, { group: "imperfection", note: CHIP }],
      );
      await openCar(page, slug, locale);
      await islandIn(page);
      const panel = panelButton(page, "front_bumper");
      // Its pin low on the screen, about its middle and high on it: the room under the pin, in px
      for (const room of [120, 330, 600]) {
        await leave(page, "front_bumper", room);
        await panel.click();
        const popover = popoverOf(page, locale, "front_bumper");
        await expect(popover).toBeVisible();
        const { top, bottom, header, screen, gap } = await popover.evaluate((element) => {
          const box = element.getBoundingClientRect();
          const bar = document.querySelector("[data-site-header]")?.getBoundingClientRect();
          // The panel's pin: its icon's plate, and its reading under it
          const pin = document.querySelector('.diagram-pin[data-panel="front_bumper"]')?.getBoundingClientRect();
          // Under the pin or over it, the space between them
          const gap = pin === undefined ? NaN : Math.max(box.top - pin.bottom, pin.top - box.bottom);
          return { top: box.top, bottom: box.bottom, header: bar?.bottom ?? NaN, screen: window.innerHeight, gap };
        });
        expect(top, `${room} px under the panel, the popover's top`).toBeGreaterThanOrEqual(header - 0.5);
        expect(bottom, `${room} px under the panel, the popover's bottom`).toBeLessThanOrEqual(screen + 0.5);
        // --popover-gap, 0.75 rem
        expect(gap, `${room} px under the panel, the popover's gap to its icon and reading`).toBeCloseTo(12, 0);
        // The close-up keeps its 7 rem beside the note
        expect((await popover.locator("a[data-view-photo]").boundingBox())?.width).toBeCloseTo(112, 0);
        await page.keyboard.press("Escape");
        await expect(popover).toBeHidden();
      }
    });

    test(`keeps an open popover's caret on its panel's icon as a scroll takes it over the icon and back, in ${locale} (DESIGN §5.2)`, async ({
      page,
    }) => {
      const slug = await inspectedCar(
        { panels: declaredPanels({ front_bumper: { state: "touch_up", microns: 210 } }) },
        [{ group: "exterior" }, { group: "imperfection", note: CHIP }],
      );
      await openCar(page, slug, locale);
      await islandIn(page);
      const panel = panelButton(page, "front_bumper");
      const popover = popoverOf(page, locale, "front_bumper");
      await leave(page, "front_bumper", 600);
      await panel.click();
      await expect.poll(() => aim(popover)).toStrictEqual({ side: "under", caret: "", aimed: true });
      // Too little room under the icon for the popover, which the scroll takes over it
      await leave(page, "front_bumper", 120);
      await expect.poll(() => aim(popover)).toStrictEqual({ side: "over", caret: "above", aimed: true });
      // And room again, where the popover may stay over the icon, its caret still with it
      await leave(page, "front_bumper", 600);
      await expect
        .poll(async () => {
          const where = await aim(popover);
          return where === null
            ? null
            : { says: where.caret === (where.side === "over" ? "above" : ""), aimed: where.aimed };
        })
        .toStrictEqual({ says: true, aimed: true });
    });

    test(`sets each panel's name, state and band on one line, and each mechanical item's name, in tables that never scroll sideways, from 768 to 1440 px, where they fill their columns, in ${locale} (DESIGN §7.2.3)`, async ({
      page,
    }) => {
      const panels = { door_rear_left: { state: "unknown" }, hood: { state: "repainted", microns: 240 } } as const;
      const plain = await inspectedCar({ panels: declaredPanels(panels) });
      // A note and its close-up, whose columns take room from the readings'
      const noted = await inspectedCar(
        { panels: declaredPanels({ ...panels, front_bumper: { state: "touch_up", microns: 210 } }) },
        [{ group: "exterior" }, { group: "imperfection", note: CHIP }],
      );
      /** The car's tables under the diagram on a tablet and a laptop, and side by side at 1440 px */
      const tablesAtEachWidth = async (slug: string) => {
        await openCar(page, slug, locale);
        const found = [];
        for (const width of [768, 1024, 1280, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          found.push({ width, ...(await tablesOf(page, locale)) });
        }
        return found;
      };
      const roomy = await tablesAtEachWidth(plain);
      // With the room, each band sits beside its figures, a panel's row a line
      for (const { width, beside } of roomy) expect(beside, `${width} px`).toStrictEqual(beside.map(() => true));
      const tight = await tablesAtEachWidth(noted);
      for (const [car, found] of [
        ["with no notes", roomy],
        ["with a note and its close-up", tight],
      ] as const) {
        for (const { width, ...tables } of found) {
          const at = `${width} px, ${car}`;
          expect(tables.names, `${at}, the panels' names`).toStrictEqual(PANEL_IDS.map(() => 1));
          expect(tables.states, `${at}, their states`).toStrictEqual(PANEL_IDS.map(() => 1));
          // Every panel's but the rear left door's, which isn't inspected
          expect(tables.bands, `${at}, their bands`).toStrictEqual(PANEL_IDS.slice(1).map(() => 1));
          expect(tables.items, `${at}, the mechanical items' names`).toStrictEqual([1, 1, 1]);
          expect(tables.sideways, `${at}, how far each table scrolls sideways`).toStrictEqual([0, 0]);
        }
        // Side by side at 1440 px, each fills its columns, its rules running to the gutter between them
        const wide = found.find(({ width }) => width === 1440);
        expect(wide?.short, `1440 px, ${car}, how far each table falls short of its columns`).toStrictEqual([0, 0]);
      }
    });
  }

  test("turns a popover's caret as a shorter window takes it over its panel's icon (DESIGN §5.2)", async ({ page }) => {
    const slug = await inspectedCar({ panels: declaredPanels({ front_bumper: { state: "touch_up", microns: 210 } }) }, [
      { group: "exterior" },
      { group: "imperfection", note: CHIP },
    ]);
    await openCar(page, slug);
    await islandIn(page);
    const popover = popoverOf(page, "en", "front_bumper");
    await leave(page, "front_bumper", 400);
    await panelButton(page, "front_bumper").click();
    await expect.poll(() => placing(popover)).toStrictEqual({ side: "under", caret: "" });
    // The window 300 px shorter, as a panel of the browser's own opens under the page, and no scroll
    await page.setViewportSize({ width: 1440, height: 600 });
    await expect.poll(() => placing(popover)).toStrictEqual({ side: "over", caret: "above" });
  });

  test("passes a popover under the header as a scroll takes its panel's icon there, as the page's words do (DESIGN §8.4)", async ({
    page,
  }) => {
    const slug = await inspectedCar({ panels: declaredPanels({ front_bumper: { state: "touch_up", microns: 210 } }) }, [
      { group: "exterior" },
      { group: "imperfection", note: CHIP },
    ]);
    await openCar(page, slug);
    await islandIn(page);
    await leave(page, "front_bumper", 600);
    await panelButton(page, "front_bumper").click();
    const popover = popoverOf(page, "en", "front_bumper");
    await expect.poll(() => placing(popover)).toStrictEqual({ side: "under", caret: "" });
    const edge = await chromeEdge(page, "header");
    await straddle(popover, "header", edge);
    await expect.poll(() => topmost(popover, "header", edge)).toStrictEqual(["header", "popover"]);
  });

  test("fades an end panel's popover a press closes in its place, or closes it at once where the browser can't keep it on top as it fades (DESIGN §5.2)", async ({
    page,
  }) => {
    const slug = await inspectedCar({ panels: declaredPanels({ front_bumper: { state: "touch_up", microns: 210 } }) }, [
      { group: "exterior" },
      { group: "imperfection", note: CHIP },
    ]);
    await openCar(page, slug);
    await islandIn(page);
    await leave(page, "front_bumper", 600);
    await panelButton(page, "front_bumper").click();
    const popover = popoverOf(page, "en", "front_bumper");
    await expect(popover).toBeVisible();
    const { onTop, ...closing } = await closeAsAPress(popover);
    expect(closing).toStrictEqual({ fades: onTop, kept: onTop, moved: 0 });
  });
});

test.describe("on a laptop's screen, with motion", () => {
  test.skip(({ isMobile }) => isMobile, "the desktop projects set the screen's size");
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

  test("grows a popover from its caret, which ends on its panel's icon, under it and over it (DESIGN §5.2)", async ({
    page,
  }) => {
    const slug = await inspectedCar({ panels: declaredPanels({ front_bumper: { state: "touch_up", microns: 210 } }) }, [
      { group: "exterior" },
      { group: "imperfection", note: CHIP },
    ]);
    await openCar(page, slug);
    await islandIn(page);
    const popover = popoverOf(page, "en", "front_bumper");
    for (const [room, side, caret] of [
      [600, "under", ""],
      [120, "over", "above"],
    ] as const) {
      await leave(page, "front_bumper", room);
      await panelButton(page, "front_bumper").click();
      await expect(popover).toBeVisible();
      await entered(popover);
      await expect.poll(() => aim(popover), `${room} px under the pin`).toStrictEqual({ side, caret, aimed: true });
      await page.keyboard.press("Escape");
      await expect(popover).toBeHidden();
    }
  });

  test("gives a popover its caret again as a second press opens it during the first's fade (DESIGN §5.2)", async ({
    page,
  }) => {
    const slug = await inspectedCar({ panels: declaredPanels({ front_bumper: { state: "touch_up", microns: 210 } }) }, [
      { group: "exterior" },
      { group: "imperfection", note: CHIP },
    ]);
    await openCar(page, slug);
    await islandIn(page);
    await leave(page, "front_bumper", 600);
    const panel = panelButton(page, "front_bumper");
    const popover = popoverOf(page, "en", "front_bumper");
    await panel.click();
    await expect(popover).toBeVisible();
    await entered(popover);
    // The first press closes it and the second opens it again as it fades
    await panel.dblclick();
    await expect(popover).toBeVisible();
    await entered(popover);
    await expect.poll(() => aim(popover)).toStrictEqual({ side: "under", caret: "", aimed: true });
  });
});

test.describe("on a tablet's screen", () => {
  test.skip(({ isMobile }) => isMobile, "the desktop projects set the screen's size");
  test.use({ viewport: { width: 768, height: 1024 }, reducedMotion: "reduce" });

  test("hangs a popover over its panel's icon where the action bar leaves no room for it under the icon (DESIGN §8.4)", async ({
    page,
  }) => {
    const slug = await inspectedCar({ panels: declaredPanels({ front_bumper: { state: "touch_up", microns: 210 } }) }, [
      { group: "exterior" },
      { group: "imperfection", note: CHIP },
    ]);
    await openCar(page, slug);
    await islandIn(page);
    const panel = panelButton(page, "front_bumper");
    const popover = popoverOf(page, "en", "front_bumper");
    await leave(page, "front_bumper", 600);
    await panel.click();
    await expect.poll(() => placing(popover)).toStrictEqual({ side: "under", caret: "" });
    const tall = (await popover.boundingBox())?.height ?? NaN;
    const bottom = await chromeEdge(page, "bottom");
    const bar = 1024 - bottom;
    expect(bar, "the action bar's height").toBeGreaterThan(0);
    await page.keyboard.press("Escape");
    // Room under the pin for the popover and its two gaps by the screen's edge, not by the bar's top
    await leave(page, "front_bumper", tall + 24 + bar / 2);
    await panel.click();
    await expect.poll(() => placing(popover)).toStrictEqual({ side: "over", caret: "above" });
    expect((await popover.boundingBox())?.y ?? NaN).toBeGreaterThanOrEqual((await chromeEdge(page, "header")) - 0.5);
  });
});

test.describe("on a screen with safe areas at its sides", () => {
  test.skip(
    ({ browserName, isMobile }) => browserName !== "chromium" || isMobile,
    "Chromium's DevTools protocol sets a desktop project's safe areas",
  );
  // A tablet held sideways, tall enough for a popover beside its pin, with a notch's safe area at
  // each side, as a phone held sideways has
  test.use({ viewport: { width: 800, height: 600 }, reducedMotion: "reduce" });

  test("keeps an end's popover within the page's gutters, clear of the safe areas (DESIGN §7.1.1)", async ({
    page,
  }) => {
    const session = await page.context().newCDPSession(page);
    await session.send("Emulation.setSafeAreaInsetsOverride", { insets: { left: 47, right: 47, top: 0, bottom: 21 } });
    const slug = await inspectedCar({ panels: declaredPanels({ rear_bumper: { state: "replaced", microns: 400 } }) });
    await openCar(page, slug);
    await islandIn(page);
    const column = await section(page).boundingBox();
    const [start, end] = [column?.x ?? NaN, (column?.x ?? NaN) + (column?.width ?? NaN)];
    expect([start, 800 - end].map(Math.round), "the page's gutters").toStrictEqual([47, 47]);
    for (const panel of ["front_bumper", "rear_bumper"] as const) {
      await panelButton(page, panel).click();
      const popover = popoverOf(page, "en", panel);
      await expect(popover).toBeVisible();
      const box = await popover.boundingBox();
      expect(box?.x, `the ${panel}'s popover's left`).toBeGreaterThanOrEqual(start - 0.5);
      expect((box?.x ?? NaN) + (box?.width ?? NaN), `the ${panel}'s popover's right`).toBeLessThanOrEqual(end + 0.5);
      await page.keyboard.press("Escape");
    }
  });
});

test.describe("at every width", () => {
  test.skip(({ isMobile }) => isMobile, "the desktop projects try every width");
  // A popover's box is its own at once, with no entrance growing it
  test.use({ reducedMotion: "reduce" });

  for (const locale of ["ar", "en"] as const) {
    test(`never scrolls sideways, and keeps an end's popover within the gutters, from 320 to 1440 px, in ${locale} (WCAG 1.4.10)`, async ({
      page,
    }) => {
      const slug = await inspectedCar({ panels: declaredPanels({ rear_bumper: { state: "replaced", microns: 400 } }) });
      await atEachWidth(page, `/${locale}/cars/${slug}`, REFLOW_WIDTHS, async (width) => {
        await hydrated(page, locale);
        expect(await sideways(page), `${width} px`).toBe(0);
        await islandIn(page);
        // The panels at the drawing's two ends, whose popovers reach nearest the screen's edges
        for (const panel of ["front_bumper", "rear_bumper"] as const) {
          await panelButton(page, panel).click();
          const popover = popoverOf(page, locale, panel);
          await expect(popover).toBeVisible();
          expect(await sideways(page), `${width} px, the ${panel}'s popover open`).toBe(0);
          // It keeps within the page's gutters, the section's edges, as the page's words do, which a
          // box past the inline start, scrolling to nowhere, would show too; within half a pixel, as
          // each browser rounds its own way
          const box = await popover.boundingBox();
          const column = await section(page).boundingBox();
          const [start, end] = [column?.x ?? NaN, (column?.x ?? NaN) + (column?.width ?? NaN)];
          expect(box?.x, `${width} px, the ${panel}'s popover's left`).toBeGreaterThanOrEqual(start - 0.5);
          expect(
            (box?.x ?? NaN) + (box?.width ?? NaN),
            `${width} px, the ${panel}'s popover's right`,
          ).toBeLessThanOrEqual(end + 0.5);
          await page.keyboard.press("Escape");
        }
      });
    });
  }
});

test("keeps the diagram as the server gave it when the island's chunk fails, and counts the failure once", async ({
  page,
  browserName,
}) => {
  const problems = await watchProblems(page);
  const failed: string[] = [];
  await page.route("**/_next/static/chunks/**", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    // What only the island's script holds: the links it opens in the viewer
    if (route.request().resourceType() !== "script" || !body.includes("a[data-view-report]"))
      return route.fulfill({ response, body });
    failed.push(route.request().url());
    return route.abort("internetdisconnected");
  });
  const beacons = watchBeacons(page, "client_error");
  const slug = await inspectedCar();
  await openCar(page, slug);
  await diagram(page).scrollIntoViewIfNeeded();
  const error = { e: "client_error", l: "en", r: "/[locale]/cars/[slug]", x: "INSPECTION" };
  await expect.poll(beacons).toStrictEqual([error]);
  expect(failed.length).toBeGreaterThan(0);
  await expect(section(page).getByText(CATALOGS.en.car.sectionError, { exact: true })).toHaveCount(0);
  // Every panel stays a tab stop of its own, and opens its popover with no script
  await expect(panelButtons(page).and(page.locator("[tabindex]"))).toHaveCount(0);
  await panelButton(page, "hood").click();
  await expect(popoverOf(page, "en", "hood")).toBeVisible();
  await page.waitForTimeout(QUIET);
  expect(beacons()).toStrictEqual([error]);
  // Chromium reports each try at the chunk; every browser logs the error the island's boundary caught
  const reports = failed.map((url) => `Failed to load resource: net::ERR_INTERNET_DISCONNECTED (${url})`);
  const caught = /^ChunkLoadError: Failed to load chunk /;
  await expectProblems(page, problems, [...(browserName === "chromium" ? reports : []), caught]);
});

test.describe("in a browser without the Popover API, as Safari 16", () => {
  test("shows the drawing's icons with no panel to press, the tables say it all, and a close-up opens in the viewer", async ({
    page,
  }) => {
    // Its script finds no Popover API, where the selector of an open popover would throw
    await unsupported(page, ":popover-open");
    await page.addInitScript(() => {
      for (const prototype of [Element.prototype, Document.prototype, DocumentFragment.prototype]) {
        for (const name of ["querySelector", "querySelectorAll", "matches", "closest"]) {
          const original: unknown = Reflect.get(prototype, name);
          if (typeof original !== "function") continue;
          Object.defineProperty(prototype, name, {
            configurable: true,
            writable: true,
            value(this: unknown, selector: unknown, ...rest: unknown[]) {
              if (String(selector).includes(":popover-open"))
                throw new DOMException(`'${String(selector)}' is not a valid selector.`, "SyntaxError");
              return Reflect.apply(original, this, [selector, ...rest]);
            },
          });
        }
      }
      for (const name of ["popover", "showPopover", "hidePopover", "togglePopover"])
        Reflect.deleteProperty(HTMLElement.prototype, name);
      for (const name of ["popoverTargetElement", "popoverTargetAction"])
        Reflect.deleteProperty(HTMLButtonElement.prototype, name);
    });
    const beacons = watchBeacons(page, "client_error");
    const slug = await inspectedCar({ panels: declaredPanels({ front_bumper: { state: "touch_up", microns: 200 } }) }, [
      { group: "exterior" },
      { group: "imperfection", note: CHIP },
    ]);
    await openCar(page, slug);
    // No rule of its own hides a closed popover there, and the stylesheet's rules for it apply
    await asIfWithout(
      page,
      /not\s*\(?\s*selector\(\s*:popover-open\s*\)/,
      "@layer base { [popover] { display: block; } }",
    );
    await islandIn(page);
    for (const button of await panelButtons(page).all()) await expect(button).toBeHidden();
    for (const popover of await section(page).locator("[popover]").all()) await expect(popover).toBeHidden();
    await expect(diagram(page).locator('.diagram-pin[data-panel="front_bumper"] > .diagram-plate')).toBeVisible();
    const table = page.getByRole("table", { name: CATALOGS.en.inspection.panels });
    await expect(table.getByRole("rowheader")).toHaveCount(13);
    await table.getByRole("link").click();
    await settled(page);
    await expect(viewer(page)).toContainText(CHIP.en);
    await page.keyboard.press("Escape");
    await expect(viewer(page)).toBeHidden();
    await page.waitForTimeout(QUIET);
    expect(beacons()).toStrictEqual([]);
  });
});

test.describe("on a phone held sideways", () => {
  // The shortest screen a popover meets (DESIGN §10.3), too short for one beside its pin, and no
  // entrance growing the popover's box
  test.use({ viewport: { width: 844, height: 390 }, reducedMotion: "reduce" });

  /**
   * Opens a panel's popover as a sheet, with the longest note and the text at twice its size, as a
   * browser set to large text gives it (WCAG 1.4.4), so the popover holds more than the sheet can show
   */
  const openTallSheet = async (page: Page) => {
    const slug = await inspectedCar({ panels: declaredPanels({ front_bumper: { state: "touch_up", microns: 200 } }) }, [
      { group: "exterior" },
      { group: "imperfection", note: LONGEST_NOTE },
    ]);
    await openCar(page, slug);
    await page.addStyleTag({ content: "html { font-size: 200%; }" });
    await islandIn(page);
    await panelButton(page, "front_bumper").click();
    const popover = popoverOf(page, "en", "front_bumper");
    await expect(popover).toBeVisible();
    return popover;
  };

  test("shows a panel's popover as a sheet along the screen's bottom edge, which scrolls in itself", async ({
    page,
  }) => {
    const popover = await openTallSheet(page);
    const sheet = await popover.evaluate((element) => {
      const { left, right, bottom, height } = element.getBoundingClientRect();
      const edges = [left, right, bottom, height].map(Math.round);
      return { edges, taller: element.scrollHeight > element.clientHeight };
    });
    // The screen's width along its bottom edge, under a band of the page, its words taller than it
    const [left, right, bottom, height] = sheet.edges;
    expect([left, right, bottom]).toStrictEqual([0, 844, 390]);
    expect(height).toBeLessThanOrEqual(390 - 48);
    expect(sheet.taller).toBe(true);
    await expect(popover).not.toHaveAttribute("data-caret");
    await expect(popover.getByRole("button", { name: CATALOGS.en.common.close })).toBeInViewport();
    // The sheet scrolls in itself to its last words, on the screen whole but for a part of a pixel, as
    // the page can't move it
    const closeup = popover.getByRole("link");
    await closeup.scrollIntoViewIfNeeded();
    await expect(closeup).toBeInViewport({ ratio: 0.99 });
    expect(await popover.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  });

  test("keeps the page still as a wheel runs the sheet's scroll past its end, as the bottom sheet's content does (DESIGN §6.1)", async ({
    page,
    isMobile,
    browserName,
  }) => {
    test.skip(isMobile && browserName === "webkit", "Playwright's mobile WebKit has no wheel events");
    test.skip(browserName === "firefox", "Playwright's wheel in Firefox scrolls the page past a contained sheet's end");
    const popover = await openTallSheet(page);
    // The sheet at the end of its scroll, and where the page stands
    const { end, scrolled } = await popover.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
      return { end: element.scrollTop, scrolled: window.scrollY };
    });
    const box = await popover.boundingBox();
    await page.mouse.move((box?.x ?? NaN) + (box?.width ?? NaN) / 2, (box?.y ?? NaN) + (box?.height ?? NaN) / 2);
    await page.mouse.wheel(0, 300);
    // A wheel back moves the sheet once the wheel before it has moved all it moves
    await page.mouse.wheel(0, -50);
    await expect.poll(() => popover.evaluate((element) => element.scrollTop)).toBeLessThan(end);
    expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  });
});

test.describe("in a browser without anchor positioning, as Safari 18", () => {
  test.skip(({ isMobile }) => isMobile, "the desktop projects set the screen's size");
  // A laptop's screen, where a browser with anchor positioning hangs a popover from its pin
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });

  test("shows a panel's popover as a sheet along the screen's bottom edge, on a laptop's screen too", async ({
    page,
  }) => {
    const slug = await inspectedCar({ panels: declaredPanels({ front_bumper: { state: "touch_up", microns: 200 } }) }, [
      { group: "exterior" },
      { group: "imperfection", note: CHIP },
    ]);
    await openCar(page, slug);
    await withoutRulesFor(page, /^\(\s*position-area\s*:\s*block-end\s*\)$/);
    await islandIn(page);
    await panelButton(page, "front_bumper").click();
    const popover = popoverOf(page, "en", "front_bumper");
    await expect(popover).toBeVisible();
    const box = await popover.boundingBox();
    const edges = [box?.x ?? NaN, (box?.x ?? NaN) + (box?.width ?? NaN), (box?.y ?? NaN) + (box?.height ?? NaN)];
    expect(edges.map(Math.round)).toStrictEqual([0, 1440, 900]);
    await expect(popover).not.toHaveAttribute("data-caret");
    await expect(popover.getByRole("button", { name: CATALOGS.en.common.close })).toBeInViewport();
  });
});

for (const locale of ["ar", "en"] as const) {
  test(`has no serious axe issue, with a popover open too, in ${locale} (NFR-A11Y-04)`, async ({ page }) => {
    const slug = await inspectedCar(
      {
        panels: declaredPanels({
          front_bumper: { state: "touch_up", microns: 200 },
          hood: { state: "repainted", microns: 240 },
          roof: { state: "unknown", microns: 150 },
        }),
        report: "pdf",
        testCenterName: "Amman Auto Check",
      },
      [{ group: "exterior" }, { group: "imperfection", note: CHIP }],
    );
    await openCar(page, slug, locale);
    await islandIn(page);
    expect(await seriousA11yIssues(page)).toStrictEqual([]);
    await panelButton(page, "front_bumper").click();
    await expect(openPopovers(page)).toHaveCount(1);
    // Axe judges the popover as it stands, its entrance over
    await openPopovers(page).evaluate((popover) =>
      Promise.all(popover.getAnimations({ subtree: true }).map(({ finished }) => finished)).then(() => 0),
    );
    expect(await seriousA11yIssues(page), "a popover open").toStrictEqual([]);
  });
}
