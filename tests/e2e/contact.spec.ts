import { expect, type Locator, type Page, test } from "@playwright/test";
import { DEMO_NUMBER } from "../../src/features/shell/domain/footer-contacts.ts";
import { formatDayOfMonth, formatMinute, formatMonth, formatShortDay, formatSlot } from "../../src/lib/format/dates.ts";
import type { AppLocale } from "../../src/lib/i18n/locales.ts";
import { PRICE_JOD } from "../../src/lib/validation/bounds.ts";
import { seriousA11yIssues } from "../support/axe.ts";
import { CarFixtures, seedCar } from "../support/car-fixture.ts";
import { CATALOGS } from "../support/catalogs.ts";
import { overlay, pushToStart } from "../support/contact.ts";
import {
  canonical,
  carPageHydrated,
  copyIntoCarPage,
  DESKTOP_FROM,
  hydrated,
  OPEN_HOURS,
  privacyLink,
  QUIET,
} from "../support/e2e-page.ts";
import { atEachSize, sideways, STICKY_BUDGET, stickyCover, textCut, textLines } from "../support/layout.ts";
import { expectProblems, PREFETCH_CUT_SHORT, watchProblems } from "../support/page-problems.ts";
import { escaped, messagePattern, startingWith } from "../support/patterns.ts";
import { computed, outlineOf } from "../support/specimen.ts";

// FR-25's contact on the car page, on a build in demo mode, as CI's is, and on the contact lab's
// pages, which show a car's page outside it with the tests' numbers (D-053). Live, Push to Start
// opens WhatsApp with the car's message, in a tab of its own from 1024 px (TC-25-1), or calls where
// the dealer gives no WhatsApp, or leads to the Visit page where they give no number (TC-25-5), its
// ring out on the way back; More ways calls and asks its questions by links, and from 1024 px
// carries the chat as a QR code (FR-25.3). In a demo nothing leaves the site: Push to Start shows
// the message it would send (TC-25-2), as FR-13.6's button does its question (TC-13-4), and a
// viewing request offers the next 7 open days in 1-hour slots within the hours and writes the slot
// into the message (TC-25-4). A sold car's page offers no contact and a reserved car's all of it,
// asking to join the waiting list. Push to Start's ignition, at a key's press as at a pointer's, is
// over within 300 ms, its ring out at its end, and lit until the preview shows where its code is
// slow to come (FR-25.2). The overlay passes axe, opens from the keyboard at once with the focus on
// its title, and from 1024 px closes at once from a key and over its time from a pointer
// (DESIGN §4.2, §8.4), and works again on the way back from a link. From 1024 px the running panel
// holds Push to Start once the title block's has gone by, the English offer waiting meanwhile
// (FR-25.8), with the title on a line, cut short where it is long, the price whole and a car's
// customs note in full (BR-45) inside its band, and a jump within the page stops clear of it; on a
// short screen the header scrolls away where the two would pass a quarter of it (DESIGN §8.4), on
// the car's page alone. The footer says whether the showroom is open now and marks today's hours,
// and its demo number shows Call's preview. At 390 px the page's last line stays clear of the
// action bar (TC-02-2). No test's page reports a problem.
//
// Below 1024 px the action bar holds the price and its customs note (BR-45) beside Call and Push to
// Start, and as the screen narrows its parts give way in turn, the actions first (B5, D-047,
// D-053): Push to Start's label takes two lines below 600 px, the button is 44 px below 420 px,
// Call's padding and the bar's gaps and gutters tighten below 390 px, Call stands its icon over its
// label below 360 px (DESIGN §7.1.1), and only then, below 352 px, the price takes a smaller step.
// The figure and its unit stay whole on one line, and the price and its note, whole, lie inside the
// bar, clear of the actions, with every control 44 px or more: below 600 px the note takes lines of
// its own under the price, which the bar, 84 px tall, holds, and on a phone under 560 px tall the
// header goes with the page, so the sticky chrome stays within a quarter of the screen (DESIGN
// §8.4).

const LOCALES = ["ar", "en"] as const;

const fixtures = new CarFixtures();
test.afterEach(() => fixtures.remove());

/** The tests' numbers the contact lab gives the dealer (contact-lab.tsx): WhatsApp's, the phone's */
const LAB_WHATSAPP = "962700000001";
const LAB_PHONE = "+962700000002";

/**
 * What a browser reports of the Visit page's 404, a page T-26 builds, as a link to it fetches its
 * data
 */
const VISIT_NOT_FOUND =
  /^Failed to load resource: the server responded with a status of 404 \(Not Found\) \(\S+\/en\/visit\b/;

/** What marks the overlay's chunk: the name of the part it exports (contact-host.tsx) */
const OVERLAY_MARKER = /["'`]ContactOverlay["'`]/;

/**
 * The running panel's widths: on each side of 1440 px, where its action's label takes one line and
 * the reference joins the price, and the narrowest and widest it is drawn at
 */
const PANEL_WIDTHS = [1024, 1100, 1280, 1439, 1440, 1920];

/** Desktop screens short enough that the header and a tall panel would pass the quarter together */
const SHORT_DESKTOPS = [
  [1024, 500],
  [1280, 540],
  [1366, 600],
] as const;

/** Tuesday 22 December 2026 at 19:30 in Amman, too late for a viewing that day, as the seed's hours end at 21:00 */
const TUESDAY_EVENING = new Date("2026-12-22T19:30:00+03:00");

/** The Saturday after it, open 09:00 to 21:00 */
const SATURDAY = "2026-12-26";

/** The 7 open days after it, Friday 25 December left out, the seed's closure (seed/settings.json) */
const VIEWING_DATES = ["2026-12-23", "2026-12-24", SATURDAY, "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30"];

/** The car's page, which holds its contact (car-page-view.tsx) */
const carArticle = (page: Page) => page.locator("article[data-car]");

/** The message a preview shows, its lines kept */
const previewed = (view: Locator) => view.locator(".contact-bubble").evaluate((bubble) => bubble.textContent ?? "");

/** Each element's words as they read, the screen reader's alone included */
const wordsOf = (elements: Locator) =>
  elements.evaluateAll((all) => all.map((element) => element.textContent?.replace(/\s+/g, " ").trim() ?? ""));

/** How many animations are under way in the view */
const moving = (view: Locator) =>
  view.evaluate(
    (element) => element.getAnimations({ subtree: true }).filter(({ playState }) => playState === "running").length,
  );

/** Waits for the view's animations to end, so the checks see it at rest */
const animationsEnded = (view: Locator) =>
  view.evaluate((element) =>
    Promise.allSettled(element.getAnimations({ subtree: true }).map((animation) => animation.finished)),
  );

/** How lit Push to Start's ring shows, 0 to 1: its brightest arc's opacity times its layer's */
const ringLit = (control: Locator) =>
  control.evaluate((element) => {
    const layer = element.querySelector(".pts-lit");
    if (layer === null) throw new Error("Push to Start shows no ring");
    const arcs = Array.from(layer.querySelectorAll("path"), (arc) => Number(getComputedStyle(arc).opacity));
    return Math.max(0, ...arcs) * Number(getComputedStyle(layer).opacity);
  });

/**
 * Watches the overlay's popover from now on: the function it gives reads how long the popover's way
 * out takes once it starts, its longest transition in ms, which a key's close makes 0 (DESIGN §4.2)
 */
const watchExit = async (page: Page) => {
  const watched = await page.evaluateHandle(() => {
    const popup = document.querySelector(".contact-popover");
    const exit = new Promise<number>((resolve, reject) => {
      if (popup === null) {
        reject(new Error("No popover is open"));
        return;
      }
      const observer = new MutationObserver(() => {
        if (!popup.hasAttribute("data-ending-style")) return;
        observer.disconnect();
        const durations = getComputedStyle(popup).transitionDuration.split(",");
        resolve(Math.max(...durations.map((duration) => Number.parseFloat(duration) * 1000)));
      });
      observer.observe(popup, { attributeFilter: ["data-ending-style"] });
    });
    // In an object, so the handle comes back before the popover leaves
    return { exit };
  });
  return () => watched.evaluate(({ exit }) => exit);
};

/**
 * The room the root's scrolling keeps at the screen's top, and the running panel's lower edge, with
 * the focus out of the header, which takes the room away
 */
const scrollRoom = (page: Page) =>
  page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const panel = document.querySelector("[data-sticky-contact]");
    return {
      padding: Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
      edge: panel?.getBoundingClientRect().bottom ?? 0,
    };
  });

/** A viewing day's chip, as it reads: tomorrow, or its day of the week, then its day and month */
function dayChip(date: string, locale: AppLocale): string {
  const day =
    date === VIEWING_DATES[0]
      ? `${CATALOGS[locale].visit.tomorrow} ${formatDayOfMonth(date, locale)}`
      : formatShortDay(date, locale);
  return `${day} ${formatMonth(date, locale)}`;
}

/**
 * The running panel's parts that lie outside its band, or outside the box that clips them, the
 * screen reader's words aside
 */
const panelFit = (panel: Locator) =>
  panel.evaluate((element) => {
    const band = element.querySelector(".sticky-contact-bar") ?? element;
    const beyond = (rect: DOMRect, box: DOMRect) =>
      rect.top < box.top - 0.5 ||
      rect.bottom > box.bottom + 0.5 ||
      rect.left < box.left - 0.5 ||
      rect.right > box.right + 0.5;
    /** The nearest box over the part that clips it, the panel's own aside */
    const clipOf = (part: Element) => {
      for (let box = part.parentElement; box !== null && box !== element; box = box.parentElement) {
        const style = getComputedStyle(box);
        if (style.overflowX !== "visible" || style.overflowY !== "visible") return box.getBoundingClientRect();
      }
      return null;
    };
    return [...band.querySelectorAll("*")]
      .filter((part) => part.closest(".sr-only") === null && part.checkVisibility())
      .filter((part) => {
        const clip = clipOf(part);
        return [...part.getClientRects()].some(
          (rect) =>
            rect.width > 0 &&
            rect.height > 0 &&
            (beyond(rect, band.getBoundingClientRect()) || (clip !== null && beyond(rect, clip))),
        );
      })
      .map((part) => `${part.tagName.toLowerCase()}.${part.getAttribute("class") ?? ""}`);
  });

test.describe("the live contact, on the contact lab's car page outside demo mode (D-053)", () => {
  // WhatsApp's pages, answered here, so nothing leaves the machine
  test.beforeEach(({ context }) =>
    context.route(/^https:\/\/(wa\.me|api\.whatsapp\.com)\//, (route) =>
      route.fulfill({ contentType: "text/html", body: "<title>WhatsApp</title>" }),
    ),
  );

  test("Push to Start opens WhatsApp with the car's message in Arabic, its reference and its address, in a tab of its own from 1024 px (TC-25-1)", async ({
    page,
    viewport,
  }) => {
    const problems = await watchProblems(page);
    await page.goto("/ar/dev/contact");
    await hydrated(page, "ar");
    const control = pushToStart(page);
    const href = (await control.getAttribute("href")) ?? "";
    expect(href).toMatch(new RegExp(`^https://wa\\.me/${LAB_WHATSAPP}\\?text=[^&]+$`));
    const message = new URL(href).searchParams.get("text") ?? "";
    expect(message).toMatch(messagePattern(CATALOGS.ar.contact.whatsapp.template));
    // The reference the page shows, and the car's own address, whose slug ends with it
    const ref = (await page.locator("h1 ~ p > bdi").first().textContent()) ?? "";
    expect(ref).not.toBe("");
    expect(message).toContain(ref);
    const address = message.split("\n").at(-1) ?? "";
    const { pathname } = new URL(address);
    expect(address).toBe(canonical(pathname));
    expect(pathname).toMatch(new RegExp(`^/ar/cars/[a-z0-9-]+-${escaped(ref.toLowerCase())}$`));

    if ((viewport?.width ?? 0) >= DESKTOP_FROM) {
      const [tab] = await Promise.all([page.context().waitForEvent("page"), control.click()]);
      await tab.waitForLoadState();
      expect(new URL(tab.url()).searchParams.get("text")).toBe(message);
      await tab.close();
      await expect(page).toHaveURL(/\/ar\/dev\/contact$/);
    } else {
      // A phone hands the chat to the app from the same tab, leaving no empty tab behind
      await control.click();
      await page.waitForURL(/^https:\/\/wa\.me\//);
      expect(new URL(page.url()).searchParams.get("text")).toBe(message);
    }
    await expectProblems(page, problems);
  });

  test("Push to Start calls the showroom where the dealer gives no WhatsApp, and leads to the Visit page where they give no number (TC-25-5)", async ({
    page,
  }) => {
    const problems = await watchProblems(page);
    await page.goto("/en/dev/contact/phone");
    await hydrated(page, "en");
    await expect(pushToStart(page)).toHaveAttribute("href", `tel:${LAB_PHONE}`);
    await expect(pushToStart(page)).toHaveText(CATALOGS.en.contact.call);
    // The one call, and no More ways, whose ways need WhatsApp
    await expect(carArticle(page).locator("a[href^='tel:']:visible")).toHaveCount(1);
    await expect(carArticle(page).locator("[data-contact-open]")).toHaveCount(0);

    await page.goto("/en/dev/contact/none");
    await hydrated(page, "en");
    await expect(pushToStart(page)).toHaveAttribute("href", "/en/visit");
    await expect(pushToStart(page)).toHaveText(CATALOGS.en.visit.title);
    await expect(carArticle(page).locator("[data-contact-event], [data-contact-open]")).toHaveCount(0);
    await expectProblems(page, problems, [], { ignoring: [PREFETCH_CUT_SHORT] });
  });

  test("More ways calls the showroom and asks the car's questions in WhatsApp by links, and from 1024 px carries Push to Start's chat as a QR code, with no serious axe issue (FR-25.3, NFR-A11Y-04)", async ({
    page,
    viewport,
  }) => {
    const problems = await watchProblems(page);
    const words = CATALOGS.ar;
    await page.goto("/ar/dev/contact");
    await hydrated(page, "ar");
    await carArticle(page).getByRole("button", { name: words.contact.more }).first().click();
    const more = overlay(page, words.contact.more);
    await expect(more.locator('[data-contact-row="call"]')).toHaveAttribute("href", `tel:${LAB_PHONE}`);
    const questions = await more
      .locator('[data-contact-row^="question:"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    expect(questions.length).toBeGreaterThan(0);
    for (const href of questions) expect(href).toMatch(new RegExp(`^https://wa\\.me/${LAB_WHATSAPP}\\?text=[^&]+$`));
    const qr = more.getByRole("figure");
    if ((viewport?.width ?? 0) >= DESKTOP_FROM) {
      await expect(qr).toBeVisible();
      await expect(qr).toHaveAccessibleName(words.contact.qr);
    }
    await animationsEnded(more);
    expect(await seriousA11yIssues(page)).toStrictEqual([]);
    // A phone loads no code for it
    if ((viewport?.width ?? 0) < DESKTOP_FROM) {
      await page.waitForTimeout(QUIET);
      await expect(qr).toHaveCount(0);
    }
    await expectProblems(page, problems);
  });

  test("closes More ways from 1024 px as it was left: at once by a key on a row that leaves or on Send, and over its time by a pointer, on More ways too (DESIGN §4.2)", async ({
    page,
    viewport,
  }) => {
    test.skip((viewport?.width ?? 0) < DESKTOP_FROM, "below 1024 px the bottom sheet hears the keys itself");
    const problems = await watchProblems(page);
    const words = CATALOGS.en;
    // A Tuesday evening, so the viewing request offers the days after it
    await page.clock.setFixedTime(TUESDAY_EVENING);
    await page.goto("/en/dev/contact");
    await hydrated(page, "en");
    // By its mark: while the overlay is open, the page behind it is hidden from screen readers
    const control = carArticle(page).locator('button[data-contact-open="more"]');
    const more = overlay(page, words.contact.more);
    const question = more.locator('[data-contact-row^="question:"]').first();
    /** Opens More ways by a key or a pointer, and watches the popover's way out from there */
    const open = async (input: "keyboard" | "pointer") => {
      if (input === "keyboard") {
        await control.focus();
        await page.keyboard.press("Enter");
      } else {
        await control.click();
      }
      await expect(more).toBeVisible();
      await animationsEnded(more);
      return watchExit(page);
    };
    /** Leaves the view for WhatsApp by the press, its chat in a tab of its own */
    const leave = async (view: Locator, press: () => Promise<void>) => {
      const [tab] = await Promise.all([page.context().waitForEvent("page"), press()]);
      await tab.close();
      await expect(view).toBeHidden();
    };

    // A key on a question's row, More ways opened by a pointer
    let exit = await open("pointer");
    await leave(more, async () => {
      await question.focus();
      await page.keyboard.press("Enter");
    });
    expect(await exit(), "a key on a question").toBe(0);

    // A pointer on a question's row, More ways opened by a key
    exit = await open("keyboard");
    await leave(more, () => question.click());
    expect(await exit(), "a pointer on a question").toBeGreaterThan(0);

    // A key on the viewing request's Send, More ways opened by a pointer
    exit = await open("pointer");
    await more.locator('[data-contact-row="viewing"]').click();
    const picker = overlay(page, words.contact.viewing.label);
    const chips = (group: string) => picker.getByRole("group", { name: startingWith(group) }).locator("label");
    await chips(words.viewing.day).first().click();
    await chips(words.viewing.time).first().click();
    await leave(picker, async () => {
      await picker.locator('[data-contact-row="send"]').focus();
      await page.keyboard.press("Enter");
    });
    expect(await exit(), "a key on Send").toBe(0);

    // A pointer on More ways itself, opened by a key, which the host closes it at
    exit = await open("keyboard");
    await control.click();
    await expect(more).toBeHidden();
    expect(await exit(), "a pointer on More ways").toBeGreaterThan(0);
    await expectProblems(page, problems);
  });

  test("lights Push to Start's ring at a key's press on its link as at a pointer's, in Firefox too (FR-25.2, DESIGN §5.8)", async ({
    page,
  }) => {
    const problems = await watchProblems(page);
    await page.goto("/en/dev/contact");
    await hydrated(page, "en");
    // The ring kept lit once it lights, its animations paused, and the chat kept from opening, so
    // the press leaves the page where it is. Firefox's click from a key on a link counts a press,
    // as a pointer's does, and says no pointer made it, as each engine's click from a key does
    await page.addStyleTag({
      content: "[data-push-to-start], [data-push-to-start] * { animation-play-state: paused !important; }",
    });
    const control = pushToStart(page);
    await control.evaluate((link) => link.addEventListener("click", (event) => event.preventDefault()));
    await control.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("[data-push-to-start][data-ignite]")).toHaveCount(1);
    await expectProblems(page, problems);
  });

  test("puts Push to Start's ring out on the way back from the page it led to, not lighting it again (D-053)", async ({
    page,
  }) => {
    const problems = await watchProblems(page);
    await page.goto("/en/dev/contact/none");
    await hydrated(page, "en");
    // The ring kept lit, as when the next page comes before the light ends: its animations paused
    await page.addStyleTag({
      content: "[data-push-to-start], [data-push-to-start] * { animation-play-state: paused !important; }",
    });
    await pushToStart(page).click();
    await expect(page).toHaveURL(/\/en\/visit$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/en\/dev\/contact\/none$/);
    await expect(page.locator("[data-push-to-start][data-ignite]")).toHaveCount(0);
    await expectProblems(page, problems, [], { ignoring: [VISIT_NOT_FOUND] });
  });
});

for (const locale of LOCALES) {
  const words = CATALOGS[locale];

  test.describe(`in a demo, in ${locale}`, () => {
    test("Push to Start opens nothing, and shows the message it would send in its place (TC-25-2)", async ({
      page,
    }) => {
      const problems = await watchProblems(page);
      const car = await seedCar("s01");
      const tabs: Page[] = [];
      page.context().on("page", (tab) => tabs.push(tab));
      const path = `/${locale}/cars/${car.slug}`;
      await page.goto(path);
      await hydrated(page, locale);
      await pushToStart(page).click();
      const preview = overlay(page, words.demo.previewTitle);
      await expect(preview).toBeVisible();
      const message = await previewed(preview);
      expect(message).toMatch(messagePattern(words.contact.whatsapp.template));
      expect(message).toContain(car.refCode);
      expect(message.split("\n").at(-1)).toBe(canonical(path));
      await expect(preview.getByText(words.demo.contactPreview)).toBeVisible();
      await page.waitForTimeout(QUIET);
      await expect(page).toHaveURL(new RegExp(`${escaped(path)}$`));
      expect(tabs).toStrictEqual([]);
      await expectProblems(page, problems);
    });

    test("the inspection's place, where none is published, asks for it, the question written in (TC-13-4)", async ({
      page,
    }) => {
      const problems = await watchProblems(page);
      await page.goto(`/${locale}/cars/${(await seedCar("s23")).slug}`);
      await hydrated(page, locale);
      await carArticle(page).getByRole("button", { name: words.contact.q.inspection }).click();
      const message = await previewed(overlay(page, words.demo.previewTitle));
      expect(message).toMatch(messagePattern(words.contact.whatsapp.question));
      expect(message.split("\n")).toContain(words.contact.q.inspection);
      await expectProblems(page, problems);
    });

    test("a viewing request offers the next 7 open days, each in 1-hour slots within its hours, and writes the slot into the message (TC-25-4)", async ({
      page,
    }) => {
      const problems = await watchProblems(page);
      await page.clock.setFixedTime(TUESDAY_EVENING);
      const car = await seedCar("s01");
      await page.goto(`/${locale}/cars/${car.slug}`);
      await hydrated(page, locale);
      await carArticle(page).getByRole("button", { name: words.contact.more }).first().click();
      await overlay(page, words.contact.more).locator('[data-contact-row="viewing"]').click();
      const picker = overlay(page, words.contact.viewing.label);
      const days = picker.getByRole("group", { name: startingWith(words.viewing.day) }).locator("label");
      expect(await wordsOf(days)).toStrictEqual(VIEWING_DATES.map((date) => dayChip(date, locale)));
      // Saturday's hours, 09:00 to 21:00, as 12 slots of an hour, the last ending at closing
      await days.nth(VIEWING_DATES.indexOf(SATURDAY)).click();
      const times = picker.getByRole("group", { name: startingWith(words.viewing.time) }).locator("label");
      expect(await wordsOf(times)).toStrictEqual(
        Array.from({ length: 12 }, (_, hour) => formatMinute((9 + hour) * 60)),
      );
      await times.filter({ hasText: "17:00" }).click();
      const slot = formatSlot({ date: SATURDAY, minute: 17 * 60 }, locale);
      await expect(picker.getByText(slot, { exact: true })).toBeVisible();
      await picker.getByRole("button", { name: words.viewing.send }).click();
      const message = await previewed(overlay(page, words.demo.previewTitle));
      expect(message).toMatch(messagePattern(words.contact.viewing.template));
      expect(message).toContain(slot);
      expect(message).toContain(car.refCode);
      await expectProblems(page, problems);
    });

    test("a sold car's page offers no contact, and a reserved car's all of it, asking to join the waiting list (FR-09.9, FR-25)", async ({
      page,
    }) => {
      const problems = await watchProblems(page);
      await page.goto(`/${locale}/cars/${await fixtures.copy("s01", "sold")}`);
      await hydrated(page, locale);
      await expect(page.getByRole("link", { name: words.car.findSimilar }).first()).toBeVisible();
      await expect(
        carArticle(page).locator("[data-push-to-start], [data-contact-event], [data-contact-open]"),
      ).toHaveCount(0);

      const reserved = await seedCar("s16");
      await page.goto(`/${locale}/cars/${reserved.slug}`);
      await hydrated(page, locale);
      await expect(carArticle(page).getByRole("button", { name: words.contact.more }).first()).toBeVisible();
      await pushToStart(page).click();
      const message = await previewed(overlay(page, words.demo.previewTitle));
      expect(message).toMatch(messagePattern(words.contact.waitlist.template));
      expect(message).toContain(reserved.refCode);
      await expectProblems(page, problems, [], { ignoring: [PREFETCH_CUT_SHORT] });
    });

    test("the overlay has no serious axe issue on More ways, the viewing request or a preview (NFR-A11Y-04)", async ({
      page,
    }) => {
      const problems = await watchProblems(page);
      await page.goto(`/${locale}/cars/${(await seedCar("s01")).slug}`);
      await hydrated(page, locale);
      await carArticle(page).getByRole("button", { name: words.contact.more }).first().click();
      const more = overlay(page, words.contact.more);
      await animationsEnded(more);
      expect(await seriousA11yIssues(page), "More ways").toStrictEqual([]);
      await more.locator('[data-contact-row="viewing"]').click();
      const picker = overlay(page, words.contact.viewing.label);
      await animationsEnded(picker);
      expect(await seriousA11yIssues(page), "the viewing request").toStrictEqual([]);
      await page.keyboard.press("Escape");
      await expect(picker).toBeHidden();
      await pushToStart(page).click();
      const preview = overlay(page, words.demo.previewTitle);
      await animationsEnded(preview);
      expect(await seriousA11yIssues(page), "the preview").toStrictEqual([]);
      await expectProblems(page, problems);
    });

    test("the footer says the showroom is open now and marks today's hours, then after them that it opens tomorrow", async ({
      page,
    }) => {
      const problems = await watchProblems(page);
      const hours = page.locator("footer [data-hours]");
      // Tuesday 22 December at 10:00, then at 21:30, in Amman: inside and after Saturday to Thursday's hours
      await page.clock.setFixedTime(OPEN_HOURS);
      await page.goto(`/${locale}`);
      await hydrated(page, locale);
      await hours.scrollIntoViewIfNeeded();
      await expect(hours.getByText(words.visit.openNow, { exact: true })).toBeVisible();
      await expect(hours.locator("[data-days~=tue]")).toHaveAttribute("data-today", "");
      await expect(hours.locator("[data-today]")).toHaveCount(1);

      await page.clock.setFixedTime(new Date("2026-12-22T21:30:00+03:00"));
      await page.reload();
      await hydrated(page, locale);
      await hours.scrollIntoViewIfNeeded();
      const opens = words.visit.closedOpens.replace("{day}", words.visit.tomorrow).replace("{time}", "09:00");
      await expect(hours.getByText(opens, { exact: true })).toBeVisible();
      await expectProblems(page, problems, [], { ignoring: [PREFETCH_CUT_SHORT] });
    });

    test("the footer's demo number shows Call's preview, masked and tagged as the demo's (Q-12, BR-14)", async ({
      page,
    }) => {
      const problems = await watchProblems(page);
      await page.goto(`/${locale}`);
      await hydrated(page, locale);
      await page.locator("footer [data-contact-open=call]").click();
      const preview = overlay(page, words.contact.call);
      await expect(preview.getByText(DEMO_NUMBER, { exact: true })).toBeVisible();
      await expect(preview.getByText(words.demo.tag, { exact: true })).toBeVisible();
      await expect(preview.getByText(words.demo.callPreview)).toBeVisible();
      await expectProblems(page, problems);
    });
  });
}

test("the contact works again on the way back from a link, the car's page as Next.js kept it (D-049)", async ({
  page,
}) => {
  const problems = await watchProblems(page);
  const car = await seedCar("s01");
  await page.goto(`/en/cars/${car.slug}`);
  await hydrated(page, "en");
  const preview = overlay(page, CATALOGS.en.demo.previewTitle);
  await pushToStart(page).click();
  await expect(preview).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(preview).toBeHidden();

  await privacyLink(page, "en").click();
  await expect(page).toHaveURL(/\/en\/privacy$/);
  await expect(page.locator("[data-push-to-start]:visible")).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/en/cars/${escaped(car.slug)}$`));
  await pushToStart(page).click();
  await expect(preview).toBeVisible();
  // What was out of sight while the page was left, the action bar and the running panel, is back
  await expect(page.locator("[data-action-bar]:not([data-away])")).toHaveCount(1);
  await expect(page.locator("[data-sticky-contact]:not([data-away])")).toHaveCount(1);
  await expectProblems(page, problems);
});

test("lights Push to Start's ring for its ignition alone, all of it over within 300 ms (FR-25.2, DESIGN §5.8)", async ({
  page,
}) => {
  const problems = await watchProblems(page);
  await page.goto(`/en/cars/${(await seedCar("s01")).slug}`);
  await hydrated(page, "en");
  const control = pushToStart(page);
  // The mark the host sets as the control is pressed, set here so the press opens nothing, and the
  // ignition held halfway
  const ends = await control.evaluate((element) => {
    element.setAttribute("data-ignite", "");
    return element.getAnimations({ subtree: true }).map((animation) => {
      animation.pause();
      animation.currentTime = 150;
      return Number(animation.effect?.getComputedTiming().endTime);
    });
  });
  expect(ends.length).toBeGreaterThan(0);
  expect(Math.max(...ends)).toBeLessThanOrEqual(300);
  expect(await ringLit(control)).toBe(1);
  // Out at its end
  await control.evaluate((element) => {
    for (const animation of element.getAnimations({ subtree: true })) animation.finish();
  });
  expect(await ringLit(control)).toBe(0);
  await expectProblems(page, problems);
});

test("keeps Push to Start's ring lit at a demo's first press until the preview shows, where its code comes after the ignition (DESIGN §5.8, D-053)", async ({
  page,
}) => {
  const problems = await watchProblems(page);
  await page.goto(`/en/cars/${(await seedCar("s01")).slug}`);
  await hydrated(page, "en");
  // The overlay's code held back past the ignition's 280 ms, as on a slow link
  const chunks = Promise.withResolvers<void>();
  const held: string[] = [];
  await page.route("**/_next/static/chunks/**", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (OVERLAY_MARKER.test(body)) {
      held.push(route.request().url());
      await chunks.promise;
    }
    return route.fulfill({ response, body });
  });
  const control = pushToStart(page);
  await control.click();
  await expect.poll(() => held.length).toBeGreaterThan(0);
  await animationsEnded(control);
  expect(await ringLit(control)).toBe(1);
  chunks.resolve();
  const preview = overlay(page, CATALOGS.en.demo.previewTitle);
  await expect(preview).toBeVisible();
  expect(await ringLit(control)).toBe(1);
  // Closed, the control waits no more, and the ring goes out
  await page.keyboard.press("Escape");
  await expect(preview).toBeHidden();
  await expect(page.locator("[data-push-to-start][data-waiting]")).toHaveCount(0);
  await expect.poll(() => ringLit(control)).toBe(0);
  await expectProblems(page, problems);
});

test("puts Push to Start's ring out as its ignition ends where a demo's preview fails to load, and counts the failure (D-047, D-053)", async ({
  page,
  browserName,
}) => {
  const problems = await watchProblems(page);
  await page.goto(`/en/cars/${(await seedCar("s01")).slug}`);
  await hydrated(page, "en");
  // The overlay's code lost, as offline, every other chunk as it comes
  const failed: string[] = [];
  await page.route("**/_next/static/chunks/**", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (!OVERLAY_MARKER.test(body)) return route.fulfill({ response, body });
    failed.push(route.request().url());
    return route.abort("internetdisconnected");
  });
  const errors: unknown[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname !== "/api/events") return;
    const body = request.postDataJSON() as { e: string };
    if (body.e === "client_error") errors.push(body);
  });
  const control = pushToStart(page);
  await control.click();
  const error = { e: "client_error", l: "en", r: "/[locale]/cars/[slug]", x: "CHUNK_CONTACT" };
  await expect.poll(() => errors).toStrictEqual([error]);
  await expect(page.locator("[data-push-to-start][data-ignite]")).toHaveCount(0);
  await expect(page.locator("[data-push-to-start][data-waiting]")).toHaveCount(0);
  expect(await ringLit(control)).toBe(0);
  await expect(overlay(page, CATALOGS.en.demo.previewTitle)).toHaveCount(0);
  expect(failed.length).toBeGreaterThan(0);
  // Chromium reports each try at the chunk, which Turbopack's runtime makes again once after a
  // network error; WebKit and Firefox report none
  const reports = failed.map((url) => `Failed to load resource: net::ERR_INTERNET_DISCONNECTED (${url})`);
  await expectProblems(page, problems, browserName === "chromium" ? reports : []);
});

test("closes Push to Start's preview at its next press from 1024 px, lighting its ring no more (D-053)", async ({
  page,
  viewport,
}) => {
  test.skip((viewport?.width ?? 0) < DESKTOP_FROM, "below 1024 px the preview's sheet covers Push to Start");
  const problems = await watchProblems(page);
  await page.goto(`/en/cars/${(await seedCar("s01")).slug}`);
  await hydrated(page, "en");
  const preview = overlay(page, CATALOGS.en.demo.previewTitle);
  const control = pushToStart(page);
  await control.click();
  await expect(preview).toBeVisible();
  await animationsEnded(control);
  await control.click();
  // No press of the pill again, as a press that lights the ring would start
  const pressing = await control.evaluate(
    (element) => element.getAnimations().filter(({ playState }) => playState === "running").length,
  );
  await expect(preview).toBeHidden();
  expect(pressing).toBe(0);
  await expectProblems(page, problems);
});

test("opens More ways from the keyboard at once, its title taking the focus, then the picker's first day, Back's row on the way back, and More ways once it closes (DESIGN §4.2, §8.4)", async ({
  page,
}) => {
  const problems = await watchProblems(page);
  const words = CATALOGS.en;
  await page.goto(`/en/cars/${(await seedCar("s01")).slug}`);
  await hydrated(page, "en");
  // By its mark: while the overlay is open, the page behind it is hidden from screen readers
  const control = carArticle(page).locator('button[data-contact-open="more"]');
  await control.focus();
  await page.keyboard.press("Enter");
  const more = overlay(page, words.contact.more);
  await expect(more).toBeVisible();
  // In place at once: a key's open moves nothing
  expect(await moving(more)).toBe(0);
  await expect(control).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(`[id="${await more.getAttribute("aria-labelledby")}"]`)).toBeFocused();

  const viewing = more.locator('[data-contact-row="viewing"]');
  await viewing.focus();
  await page.keyboard.press("Enter");
  const picker = overlay(page, words.contact.viewing.label);
  await expect(picker.locator("input").first()).toBeFocused();
  await picker.getByRole("button", { name: words.common.back, exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(viewing).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(more).toBeHidden();
  await expect(control).toBeFocused();
  await expect(control).toHaveAttribute("aria-expanded", "false");
  await expectProblems(page, problems);
});

test("a viewing day's or time's chip is an outline chip, filled with --ink once chosen, its words in the page's ground, under the pointer too, and ringed for its hidden radio's keyboard focus (DESIGN §3.5, FR-25.4)", async ({
  page,
}) => {
  const problems = await watchProblems(page);
  const words = CATALOGS.en;
  await page.clock.setFixedTime(TUESDAY_EVENING);
  await page.goto(`/en/cars/${(await seedCar("s01")).slug}`);
  await hydrated(page, "en");
  const [ink, ground, line, accent] = [
    await computed(page, "color", "var(--ink)"),
    await computed(page, "color", "var(--bg)"),
    await computed(page, "color", "var(--line)"),
    await computed(page, "color", "var(--accent)"),
  ];
  // From the keyboard, so the picker's first day takes the focus as a key gave it
  await carArticle(page).locator('button[data-contact-open="more"]').focus();
  await page.keyboard.press("Enter");
  await overlay(page, words.contact.more).locator('[data-contact-row="viewing"]').focus();
  await page.keyboard.press("Enter");
  const days = overlay(page, words.contact.viewing.label)
    .getByRole("group", { name: startingWith(words.viewing.day) })
    .locator("label");
  await expect(days.first().locator("input")).toBeFocused();
  expect(await outlineOf(days.first())).toStrictEqual(["solid", "2px", accent]);

  // The outline chip: its line round it, nothing filled, and 44 px tall
  const saturday = days.nth(VIEWING_DATES.indexOf(SATURDAY));
  await expect(saturday).toHaveCSS("border-top-color", line);
  await expect(saturday).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  expect((await saturday.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await saturday.click();
  for (const pointer of ["on it", "away"] as const) {
    if (pointer === "away") await page.mouse.move(0, 0);
    await expect(saturday, pointer).toHaveCSS("background-color", ink);
    await expect(saturday, pointer).toHaveCSS("border-top-color", ink);
    await expect(saturday, pointer).toHaveCSS("color", ground);
  }
  await expectProblems(page, problems);
});

test.describe("from 1024 px, a car's page a link has left, kept out of sight (D-049)", () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < DESKTOP_FROM, "below 1024 px the running panel isn't drawn");

  /**
   * The panel's height the root holds, which a car's page shown next would take, and the room its
   * scrolling keeps for a panel, as the page has them alone, with the focus out of the header, which
   * takes the room away
   */
  const panelRoom = (page: Page) =>
    page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      const root = getComputedStyle(document.documentElement);
      return { height: root.getPropertyValue("--sc-height"), padding: root.scrollPaddingTop };
    });

  // A car whose panel holds the customs note in English, and in Arabic one without the note and one
  // with it, each on a screen too short for the header and the panel within a quarter of its height
  for (const [locale, key, height] of [
    ["en", "s28", 540],
    ["ar", "s01", 500],
    ["ar", "s28", 580],
  ] as const) {
    test(`keeps the next page's header sticky, where the car's page let it scroll away, and its root clear of the panel's height and room, the car's page letting it scroll away again on the way back, in ${locale} at ${height} px tall (DESIGN §8.4)`, async ({
      page,
    }) => {
      const problems = await watchProblems(page);
      const header = page.locator("[data-site-header]");
      await page.setViewportSize({ width: 1280, height });
      await page.goto(`/${locale}/cars/${(await seedCar(key)).slug}`);
      await hydrated(page, locale);
      await expect(header).toHaveCSS("position", "static");
      await privacyLink(page, locale).click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/privacy$`));
      await expect(header).toHaveCSS("position", "sticky");
      const kept = await panelRoom(page);
      // Back, Next.js shows the car's page as it kept it, its panel no longer away
      await page.goBack();
      await expect(page).toHaveURL(new RegExp(`/${locale}/cars/`));
      await expect(page.locator("[data-sticky-contact]:not([data-away])")).toHaveCount(1);
      await expect(header).toHaveCSS("position", "static");
      // The privacy page loaded on its own
      await page.goto(`/${locale}/privacy`);
      await hydrated(page, locale);
      expect(kept).toStrictEqual(await panelRoom(page));
      await expectProblems(page, problems, [], { ignoring: [PREFETCH_CUT_SHORT] });
    });
  }

  test("keeps the next page's header sticky and its root clear of a panel no code of its own marks, as a car's page left before its code came holds, the header scrolling away again on the way back (D-054)", async ({
    page,
  }) => {
    const problems = await watchProblems(page);
    const header = page.locator("[data-site-header]");
    const car = page.locator("[data-car]");
    const unmarked = page.locator("[data-sticky-contact]:not([data-away])");
    await page.setViewportSize({ width: 1280, height: 540 });
    await page.goto(`/en/cars/${(await seedCar("s28")).slug}`);
    await carPageHydrated(page);
    // A copy of the panel's markup stands in for the server's panel of a page a link leaves before
    // its code came, as the shell's code can run first on a slow phone
    await copyIntoCarPage(page.locator("[data-sticky-contact]"));
    await expect(unmarked).toHaveCount(2);
    await expect(header).toHaveCSS("position", "static");
    await privacyLink(page, "en").click();
    await expect(page).toHaveURL(/\/en\/privacy$/);
    // A client navigation left the car's page in the document, out of sight
    await expect(car).toHaveCount(1);
    await expect(car).toBeHidden();
    await expect(header).toHaveCSS("position", "sticky");
    const kept = await panelRoom(page);
    await page.goBack();
    await expect(page).toHaveURL(/\/en\/cars\//);
    await expect(unmarked).toHaveCount(2);
    await expect(header).toHaveCSS("position", "static");
    // The privacy page loaded on its own
    await page.goto("/en/privacy");
    await hydrated(page, "en");
    expect(kept).toStrictEqual(await panelRoom(page));
    await expectProblems(page, problems, [], { ignoring: [PREFETCH_CUT_SHORT] });
  });

  test("keeps the next page's header sticky where React draws the car's page anew out of sight, with a panel no code of its own marks, and lets it scroll away again on the way back (D-054)", async ({
    page,
  }) => {
    const problems = await watchProblems(page);
    const header = page.locator("[data-site-header]");
    const car = page.locator("[data-car]");
    const unmarked = page.locator("[data-sticky-contact]:not([data-away])");
    await page.setViewportSize({ width: 1280, height: 540 });
    await page.goto(`/en/cars/${(await seedCar("s28")).slug}`);
    await carPageHydrated(page);
    await privacyLink(page, "en").click();
    await expect(page).toHaveURL(/\/en\/privacy$/);
    // A client navigation left the car's page in the document, out of sight
    await expect(car).toHaveCount(1);
    await expect(car).toBeHidden();
    await expect(header).toHaveCSS("position", "sticky");
    // React draws a page a link left before its content hydrated anew out of sight, in place of the
    // server's markup: a panel comes into the hidden page, which no code of its own marks
    await copyIntoCarPage(page.locator("[data-sticky-contact]"));
    await expect(page.locator("[data-sticky-contact]")).toHaveCount(2);
    await expect(header).toHaveCSS("position", "sticky");
    await expect(unmarked).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/\/en\/cars\//);
    await expect(unmarked).toHaveCount(2);
    await expect(header).toHaveCSS("position", "static");
    await expectProblems(page, problems, [], { ignoring: [PREFETCH_CUT_SHORT] });
  });
});

test.describe("from 1024 px, the running panel (FR-25.8)", () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < DESKTOP_FROM, "below 1024 px the action bar holds the contact");
  // A browser whose first language is English, so an Arabic page offers English (FR-01.2a)
  test.use({ locale: "en-GB" });

  for (const [width, height] of [
    [1366, 768],
    [1366, 600],
  ] as const) {
    test(`holds Push to Start under the header once the title block's has gone by, the English offer waiting meanwhile, at ${width} x ${height} (D-053)`, async ({
      page,
    }) => {
      const problems = await watchProblems(page);
      await page.setViewportSize({ width, height });
      await page.goto(`/ar/cars/${(await seedCar("s01")).slug}`);
      await hydrated(page, "ar");
      const panel = page.locator("[data-sticky-contact]");
      const offer = page.locator("[data-locale-prompt]");
      await expect(offer).toBeVisible();
      await expect(panel).not.toHaveAttribute("data-shown");

      await page.evaluate(() => window.scrollTo({ top: 1500, behavior: "instant" }));
      await expect(panel).toHaveAttribute("data-shown");
      await expect(panel.locator("[data-push-to-start]")).toBeVisible();
      await expect(offer).toBeHidden();
      expect(await stickyCover(page)).toBeLessThanOrEqual(height * STICKY_BUDGET);

      // Back at the top the title block holds the contact again, and the offer shows
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await expect(panel).not.toHaveAttribute("data-shown");
      await expect(offer).toBeVisible();
      await expectProblems(page, problems);
    });
  }

  for (const locale of LOCALES) {
    test(`holds the title on a line, cut short where it is long, the price whole and a car's customs note in full inside its band, from 1024 px, in ${locale} (BR-45)`, async ({
      page,
    }) => {
      const problems = await watchProblems(page);
      const note = CATALOGS[locale].car.priceBeforeCustoms;
      // A car not cleared through customs at the seed's price, the dearest a dealer can set and
      // sold, and a cleared car at the dearest price whose title is long, its trim near the 60
      // characters a dealer may type
      const cars = [
        { slug: (await seedCar("s28")).slug, customs: true, long: false },
        {
          slug: await fixtures.copy("s28", "published", { changes: { priceJod: PRICE_JOD.max } }),
          customs: true,
          long: false,
        },
        { slug: await fixtures.copy("s28", "sold"), customs: true, long: false },
        {
          slug: await fixtures.copy("s05", "published", {
            changes: { priceJod: PRICE_JOD.max, trim: "Platinum Hybrid AWD Limited Edition Technology Package" },
          }),
          customs: false,
          long: true,
        },
      ];
      const panel = page.locator("[data-sticky-contact]");
      for (const { slug, customs, long } of cars) {
        await page.setViewportSize({ width: DESKTOP_FROM, height: 768 });
        await page.goto(`/${locale}/cars/${slug}`);
        await hydrated(page, locale);
        for (const width of PANEL_WIDTHS) {
          const at = `${slug} at ${width} px`;
          await page.setViewportSize({ width, height: 768 });
          await page.evaluate(() => window.scrollTo({ top: 1500, behavior: "instant" }));
          await expect(panel, at).toHaveAttribute("data-shown");
          await animationsEnded(panel);
          expect(await panelFit(panel), at).toStrictEqual([]);
          // The long title cut short where the panel is narrowest, its words ending in an ellipsis
          if (long && width === DESKTOP_FROM) {
            const title = panel.locator(".sticky-contact-bar p[aria-hidden='true']").first().locator("span");
            expect(await textCut(title), at).toStrictEqual({
              overflowX: "hidden",
              textOverflow: "ellipsis",
              cut: true,
            });
          }
          await expect(panel.getByText(note, { exact: true }), at).toHaveCount(customs ? 1 : 0);
          if (customs) await expect(panel.getByText(note, { exact: true }), at).toBeVisible();
        }
      }
      await expectProblems(page, problems, [], { ignoring: [PREFETCH_CUT_SHORT] });
    });

    // A test for each motion setting, as the two in one took WebKit past 25 s even at a low load
    for (const [reducedMotion, motion] of [
      ["no-preference", "with motion"],
      ["reduce", "under reduced motion"],
    ] as const) {
      test(`keeps the header and the panel within a quarter of a short screen's height, ${motion}, in ${locale} (DESIGN §8.4)`, async ({
        page,
      }) => {
        const problems = await watchProblems(page);
        await page.emulateMedia({ reducedMotion });
        // A car not cleared through customs, whose panel holds the note, and one cleared, each
        // loaded at each size by atEachSize, which reloads a page it has loaded: Firefox shows a
        // page it goes to again from its cache and asks the server for it behind it, as the
        // server's stale-while-revalidate lets it, and Playwright's Firefox waits on that as a
        // navigation that never ends
        for (const slug of [(await seedCar("s28")).slug, (await seedCar("s01")).slug]) {
          await atEachSize(page, `/${locale}/cars/${slug}`, SHORT_DESKTOPS, async (width, height) => {
            const at = `${slug} at ${width} x ${height}, ${motion}`;
            await hydrated(page, locale);
            await page.evaluate(() => window.scrollTo({ top: 1500, behavior: "instant" }));
            const panel = page.locator("[data-sticky-contact]");
            await expect(panel, at).toHaveAttribute("data-shown");
            await animationsEnded(panel);
            expect(await stickyCover(page), at).toBeLessThanOrEqual(height * STICKY_BUDGET);
            // A scroll stops clear of the panel, wherever it hangs (DESIGN §8.4)
            const { padding, edge } = await scrollRoom(page);
            expect(padding, at).toBeCloseTo(edge, 0);
          });
        }
        await expectProblems(page, problems, [], { ignoring: [PREFETCH_CUT_SHORT] });
      });
    }
  }

  // An English page, and an Arabic page whose English offer shows on a screen too short for the
  // header and the offer together, where the header scrolls away until the panel shows and the
  // offer steps aside for it (D-047)
  for (const [locale, size, where] of [
    ["en", null, "in en"],
    ["ar", { width: 1366, height: 600 }, "in ar, the English offer showing on a short screen"],
  ] as const) {
    test(`stops a jump within the page clear of the panel, the panel hidden as it began, ${where} (DESIGN §7.2.3)`, async ({
      page,
    }) => {
      const problems = await watchProblems(page);
      // An instant jump, so the panel shows only once it has landed
      await page.emulateMedia({ reducedMotion: "reduce" });
      if (size !== null) await page.setViewportSize(size);
      await page.goto(`/${locale}/cars/${(await seedCar("s01")).slug}`);
      await hydrated(page, locale);
      if (size !== null) await expect(page.locator("[data-locale-prompt]")).toBeVisible();
      const panel = page.locator("[data-sticky-contact]");
      // From the page's top, the panel hidden, by a click in the page, which scrolls nothing
      // before it
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await expect(panel).not.toHaveAttribute("data-shown");
      await page
        .locator('a[href="#inspection"]')
        .first()
        .evaluate((link: HTMLElement) => link.click());
      await expect(panel).toHaveAttribute("data-shown");
      await animationsEnded(panel);
      const top = await page.locator("#inspection").evaluate((section) => section.getBoundingClientRect().top);
      const bottom = await panel.evaluate((element) => element.getBoundingClientRect().bottom);
      expect(top).toBeGreaterThanOrEqual(bottom - 0.5);
      await expectProblems(page, problems);
    });
  }
});

/**
 * Phones upright from 320 px, on each side of each width the bar's parts give way at, a small phone
 * with the browser's bars, 548 px tall, and phones held sideways, where the header scrolls away
 */
const BAR_SIZES = [
  [320, 568],
  [340, 640],
  [351, 700],
  [352, 700],
  [359, 780],
  [360, 780],
  [375, 548],
  [375, 667],
  [389, 844],
  [390, 844],
  [414, 896],
  [419, 896],
  [420, 896],
  [430, 932],
  [480, 800],
  [599, 900],
  [600, 960],
  [568, 320],
  [667, 375],
  [844, 390],
] as const;

/**
 * The bar's height for a car not cleared through customs: 84 px below 600 px wide, where the note
 * takes lines of its own under the price, and 64 px from there and on a screen 480 px tall or less,
 * where it goes under the price if it can't sit beside it
 */
function barHeight(width: number, short: boolean) {
  return width < 600 && !short ? 84 : 64;
}

/** In the page: the action bar's price, its note and its actions, measured against the bar and the price's column */
function barFit(bar: Element) {
  const box = bar.getBoundingClientRect();
  const figure = bar.querySelector("bdi");
  const quantity = figure?.parentElement ?? null;
  const unit = quantity?.querySelector("[aria-hidden]") ?? null;
  const note = quantity?.nextElementSibling ?? null;
  // The bar's start, which holds the price: the price, as wide as the actions leave it
  const column = quantity?.parentElement?.parentElement ?? null;
  const [call, pushToStart] = [...bar.querySelectorAll("a, button")];
  if (!figure || !unit || !column || !call || !pushToStart) throw new Error("The bar lacks its price or its actions");
  const rtl = getComputedStyle(bar).direction === "rtl";
  const parts = [figure, unit, note].filter((part) => part !== null);
  // The parts that reach past an element's box by more than half a pixel
  const beyond = (container: Element) => {
    const edge = container.getBoundingClientRect();
    return parts
      .filter((part) => {
        const rect = part.getBoundingClientRect();
        return (
          rect.top < edge.top - 0.5 ||
          rect.bottom > edge.bottom + 0.5 ||
          rect.left < edge.left - 0.5 ||
          rect.right > edge.right + 0.5
        );
      })
      .map((part) => part.textContent);
  };
  // The actions' start, Call's edge nearer the price
  const callBox = call.getBoundingClientRect();
  const actionsStart = rtl ? callBox.right : callBox.left;
  const figureBox = figure.getBoundingClientRect();
  const unitBox = unit.getBoundingClientRect();
  const icon = call.querySelector("svg")?.getBoundingClientRect();
  const callWords = [...call.querySelectorAll("span")].find(
    (span) => span.textContent?.trim() && !span.querySelector("svg"),
  );
  return {
    figureLines: figure.getClientRects().length,
    unitLines: unit.getClientRects().length,
    sameLine: unitBox.top < figureBox.bottom && unitBox.bottom > figureBox.top,
    outside: beyond(bar),
    outsideColumn: beyond(column),
    intoActions: parts
      .filter((part) => {
        const rect = part.getBoundingClientRect();
        return rtl ? rect.left < actionsStart - 0.5 : rect.right > actionsStart + 0.5;
      })
      .map((part) => part.textContent),
    barHeight: Math.round(box.height),
    controls: [call, pushToStart].map((control) => {
      const rect = control.getBoundingClientRect();
      return { width: Math.round(rect.width), height: Math.round(rect.height) };
    }),
    callStacked:
      icon !== undefined &&
      icon.height > 0 &&
      callWords !== undefined &&
      callWords.getBoundingClientRect().top >= icon.bottom - 1,
  };
}

test.describe("the action bar, below 1024 px (FR-02.2)", () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) >= DESKTOP_FROM, "from 1024 px the title block holds the price");

  test("at 390 px, scrolled to its end, a car's page keeps its last line clear of the action bar, its customs note's too (TC-02-2)", async ({
    page,
  }) => {
    const problems = await watchProblems(page);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const key of ["s01", "s28"]) {
      await page.goto(`/en/cars/${(await seedCar(key)).slug}`);
      await hydrated(page, "en");
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
      const bar = page.locator("[data-action-bar]");
      await expect(bar, key).toBeInViewport();
      const barTop = (await bar.boundingBox())?.y ?? 0;
      expect(barTop, key).toBeGreaterThan(0);
      const last = await page.locator("footer").getByRole("link").last().boundingBox();
      expect((last?.y ?? Infinity) + (last?.height ?? 0), key).toBeLessThanOrEqual(barTop);
    }
    await expectProblems(page, problems, [], { ignoring: [PREFETCH_CUT_SHORT] });
  });

  // A car not cleared through customs, at the seed's price, at six figures, as wide as any price of
  // six is in Martian Mono's even figures, and at seven, the most a price can be: a test each, as
  // the three at every size took WebKit's phone past a test's 30 s, and each in two parts of the
  // sizes, as one price at all 20 took it past 20 s even at a low load
  const prices = [
    { name: "the seed's price", slug: async () => (await seedCar("s28")).slug },
    { name: "six figures", slug: () => fixtures.copy("s28", "published", { changes: { priceJod: 125_000 } }) },
    { name: "seven figures", slug: () => fixtures.copy("s28", "published", { changes: { priceJod: PRICE_JOD.max } }) },
  ];
  const uprightTo390 = ([width, height]: readonly [number, number]) => width <= 390 && width < height;
  const parts = [
    { name: "upright to 390 px", sizes: BAR_SIZES.filter(uprightTo390) },
    { name: "wider, and held sideways", sizes: BAR_SIZES.filter((size) => !uprightTo390(size)) },
  ];
  for (const locale of LOCALES) {
    for (const { name, slug } of prices) {
      for (const part of parts) {
        test(`keeps the price and its note whole and inside it, as its actions give way in turn, at ${name} in ${locale}, ${part.name}`, async ({
          page,
        }) => {
          const problems = await watchProblems(page);
          await atEachSize(page, `/${locale}/cars/${await slug()}`, part.sizes, async (width, height) => {
            const at = `${name} at ${width} x ${height}`;
            // A screen 30rem tall or less, where the header scrolls away
            const short = height <= 480;
            const fit = await page.locator("[data-action-bar]").evaluate(barFit);
            expect(fit.figureLines, at).toBe(1);
            expect(fit.unitLines, at).toBe(1);
            expect(fit.sameLine, at).toBe(true);
            expect(fit.outside, at).toStrictEqual([]);
            expect(fit.outsideColumn, at).toStrictEqual([]);
            expect(fit.intoActions, at).toStrictEqual([]);
            expect(fit.barHeight, at).toBe(barHeight(width, short));
            for (const control of fit.controls) {
              expect(control.width, at).toBeGreaterThanOrEqual(44);
              expect(control.height, at).toBeGreaterThanOrEqual(44);
            }
            // The actions' order: Push to Start's label on two lines, then the button at 44 px,
            // then Call's icon over its label, which a short screen keeps beside it
            expect(await textLines(page.locator("[data-action-bar] [data-push-to-start]")), at).toBe(
              width < 600 ? 2 : 1,
            );
            expect(fit.controls[1]?.height, at).toBe(width < 420 || short ? 44 : 52);
            expect(fit.callStacked, at).toBe(width < 360 && !short);
            expect(await sideways(page), at).toBe(0);
            // Scrolled down the page, the header, where it holds, and the bar within a quarter of
            // the screen
            await page.evaluate(() => window.scrollTo({ top: 600, behavior: "instant" }));
            expect(await stickyCover(page), at).toBeLessThanOrEqual(height * STICKY_BUDGET);
          });
          await expectProblems(page, problems, [], { ignoring: [PREFETCH_CUT_SHORT] });
        });
      }
    }
  }
});
