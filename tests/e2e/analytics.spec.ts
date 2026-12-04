import { expect, type Page, test } from "@playwright/test";
import { CarFixtures, seedCar } from "../support/car-fixture.ts";
import { CATALOGS } from "../support/catalogs.ts";
import { overlay, pushToStart } from "../support/contact.ts";
import {
  copyOnShare,
  DESKTOP_FROM,
  hydrated,
  OPEN_HOURS,
  privacyLink,
  QUIET,
  watchBeacons,
} from "../support/e2e-page.ts";
import { expectProblems, watchProblems } from "../support/page-problems.ts";
import { startingWith } from "../support/patterns.ts";

// FR-47's client in the browser. On the shell lab's failing page, whose segment error reports itself
// (NFR-OBS-02): with Global Privacy Control on, the page sends no beacon (FR-47.3, TC-47-3); with it
// off, the error goes to API-03 as one beacon of text/plain JSON, which answers 204 and sets no
// cookie (FR-47). A dev path names its page by the catch-all's template. On a car's page (FR-09): its
// view once in each page view, again after a link away and back, its shares and its contacts each
// time, Push to Start's preview standing in for WhatsApp in a demo (FR-25.7, D-053), and More ways'
// Call, questions and viewing request each as it goes, though no view's opening and no press that
// closes the preview, nothing with Global Privacy Control on, and no view from the 404 of a car the
// site showed. On the analytics lab's two pages, which stand in for two cars' pages with the
// signature feature a car's page doesn't have yet: a page view's events across navigations
// (FR-47.6), nothing at all with Global Privacy Control on, and an error nothing catches, counted
// once.

/** The mark in session storage that makes the lab's failing page fail (dev/shell/failing) */
const FAIL_KEY = "muftah:fail";
const FAILING = "/en/dev/shell/failing";

/** The analytics lab's cars (dev/analytics) */
const LAB_CARS = ["01923456-7890-7abc-8def-0000000000a1", "01923456-7890-7abc-8def-0000000000a2"] as const;

/** The error the failing page throws, which React reports */
const FAILED_PAGE = [/^Error: The shell lab's failing page fails, as session storage asks\b/];

const isBeacon = (url: string) => new URL(url).pathname === "/api/events";

/** What only the beacon's chunk holds: API-03's address (src/lib/analytics/beacon.ts) */
const BEACON_MARKER = /["'`]\/api\/events["'`]/;

/** Turns Global Privacy Control on in the page's browser, as Firefox and Brave can */
async function turnOnGpc(page: Page) {
  await page.addInitScript(() =>
    Object.defineProperty(Navigator.prototype, "globalPrivacyControl", { configurable: true, get: () => true }),
  );
}

/** Opens Push to Start's preview, as a demo shows the message in WhatsApp's place, and closes it again */
async function previewPushToStart(page: Page, locale: "ar" | "en") {
  const preview = overlay(page, CATALOGS[locale].demo.previewTitle);
  await pushToStart(page).click();
  await expect(preview).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(preview).toBeHidden();
}

/** The scripts the page loads that hold the beacon */
function watchBeaconScripts(page: Page): string[] {
  const scripts: string[] = [];
  page.on("response", async (response) => {
    if (response.request().resourceType() !== "script") return;
    if (BEACON_MARKER.test(await response.text().catch(() => ""))) scripts.push(response.url());
  });
  return scripts;
}

/**
 * A check that the page's beacons have carried the bodies expected so far and the more given, in
 * their order, and nothing else
 */
function watchSent(page: Page): (...more: unknown[]) => Promise<void> {
  const beacons = watchBeacons(page);
  const sent: unknown[] = [];
  return async (...more) => {
    sent.push(...more);
    await expect.poll(beacons).toStrictEqual(sent);
  };
}

test.describe("the failing page", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript((key) => sessionStorage.setItem(key, "1"), FAIL_KEY);
  });

  test("sends no beacon, and loads nothing to send one, with Global Privacy Control on (TC-47-3)", async ({ page }) => {
    const problems = await watchProblems(page);
    await turnOnGpc(page);
    const beacons = watchBeacons(page);
    const scripts = watchBeaconScripts(page);
    await page.goto(FAILING);
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    await page.waitForTimeout(QUIET);
    expect(beacons()).toStrictEqual([]);
    expect(scripts).toStrictEqual([]);
    await expectProblems(page, problems, FAILED_PAGE);
  });

  test("sends the page's error as one beacon of text/plain JSON, answered 204 with no cookie", async ({ page }) => {
    const problems = await watchProblems(page);
    const beacons = watchBeacons(page);
    const answered = page.waitForResponse((response) => isBeacon(response.url()));
    await page.goto(FAILING);
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    const response = await answered;
    const request = response.request();
    expect(request.method()).toBe("POST");
    expect(await request.headerValue("content-type")).toMatch(/^text\/plain\b/);
    expect(request.postDataJSON()).toStrictEqual({
      e: "client_error",
      l: "en",
      r: "/[locale]/[...rest]",
      x: "SEGMENT",
    });
    expect(response.status()).toBe(204);
    expect(await response.headerValue("set-cookie")).toBeNull();
    await page.waitForTimeout(QUIET);
    expect(beacons()).toHaveLength(1);
    await expectProblems(page, problems, FAILED_PAGE);
  });
});

test.describe("a car's page", () => {
  const fixtures = new CarFixtures();
  test.afterEach(() => fixtures.remove());

  test("sends the car's view once in each page view, again after a link away and back, and a share and a contact each time (FR-47.6, FR-25.7)", async ({
    page,
  }) => {
    await copyOnShare(page);
    const problems = await watchProblems(page);
    const car = await seedCar("s01");
    const expectSent = watchSent(page);
    const view = { e: "car_view", c: car.id, l: "ar" };
    const share = { e: "share_native", c: car.id, l: "ar" };
    const contact = { e: "contact_whatsapp", c: car.id, l: "ar" };

    await page.goto(`/ar/cars/${car.slug}`);
    await expectSent(view);
    await hydrated(page, "ar");
    // A share each time, from the title block's Share and from the page end's
    for (const at of [0, 1]) {
      await page.getByRole("button", { name: CATALOGS.ar.car.share, exact: true }).nth(at).click();
      await expectSent(share);
    }
    // A contact each time Push to Start is pressed
    for (let press = 0; press < 2; press += 1) {
      await previewPushToStart(page, "ar");
      await expectSent(contact);
    }

    // The page a link leads on to sends no view of its own, and the way back shows the car's page as
    // Next.js kept it, in a new page view
    await privacyLink(page, "ar").click();
    await expect(page).toHaveURL(/\/ar\/privacy$/);
    await page.waitForTimeout(QUIET);
    await expectSent();
    await page.goBack();
    await expectSent(view);

    await page.waitForTimeout(QUIET);
    await expectSent();
    await expectProblems(page, problems);
  });

  test("sends a contact for each of More ways' calls and questions and for the viewing request's Send, and none for opening them (FR-25.7)", async ({
    page,
  }) => {
    await page.clock.setFixedTime(OPEN_HOURS);
    const problems = await watchProblems(page);
    const car = await seedCar("s01");
    const expectSent = watchSent(page);
    const words = CATALOGS.en;
    const event = (name: string) => ({ e: name, c: car.id, l: "en" });
    const back = page.getByRole("dialog").getByRole("button", { name: words.common.back, exact: true });

    await page.goto(`/en/cars/${car.slug}`);
    await expectSent(event("car_view"));
    await hydrated(page, "en");
    await page.getByRole("button", { name: words.contact.more, exact: true }).first().click();
    const more = overlay(page, words.contact.more);
    await expect(more).toBeVisible();
    await page.waitForTimeout(QUIET);
    await expectSent();
    // In a demo Call shows its preview, and a question the message it would send
    await more.locator('[data-contact-row="call"]').click();
    await expectSent(event("contact_call"));
    await back.click();
    await more.locator('[data-contact-row^="question:"]').first().click();
    await expectSent(event("contact_whatsapp"));
    await back.click();
    await more.locator('[data-contact-row="viewing"]').click();
    const picker = overlay(page, words.contact.viewing.label);
    await picker
      .getByRole("group", { name: startingWith(words.viewing.day) })
      .locator("label")
      .first()
      .click();
    await picker
      .getByRole("group", { name: startingWith(words.viewing.time) })
      .locator("label")
      .first()
      .click();
    // Opening the request and choosing its day and time count nothing, so the count is Send's
    await page.waitForTimeout(QUIET);
    await expectSent();
    await picker.getByRole("button", { name: words.viewing.send }).click();
    await expectSent(event("contact_viewing"));

    await page.waitForTimeout(QUIET);
    await expectSent();
    await expectProblems(page, problems);
  });

  test("sends a contact for the press that opens Push to Start's preview, and none for the press that closes it, from 1024 px (FR-25.7)", async ({
    page,
    viewport,
  }) => {
    test.skip((viewport?.width ?? 0) < DESKTOP_FROM, "below 1024 px the preview's sheet covers Push to Start");
    const problems = await watchProblems(page);
    const car = await seedCar("s01");
    const expectSent = watchSent(page);
    const preview = overlay(page, CATALOGS.en.demo.previewTitle);
    await page.goto(`/en/cars/${car.slug}`);
    await expectSent({ e: "car_view", c: car.id, l: "en" });
    await hydrated(page, "en");
    await pushToStart(page).click();
    await expect(preview).toBeVisible();
    await expectSent({ e: "contact_whatsapp", c: car.id, l: "en" });
    await pushToStart(page).click();
    await expect(preview).toBeHidden();
    await page.waitForTimeout(QUIET);
    await expectSent();
    await expectProblems(page, problems);
  });

  test("sends nothing with Global Privacy Control on, and loads nothing to, while Share and Push to Start work (TC-47-3)", async ({
    page,
  }) => {
    await copyOnShare(page);
    await turnOnGpc(page);
    const problems = await watchProblems(page);
    const beacons = watchBeacons(page);
    const scripts = watchBeaconScripts(page);
    await page.goto(`/en/cars/${(await seedCar("s01")).slug}`);
    await hydrated(page, "en");
    await page.getByRole("button", { name: CATALOGS.en.car.share, exact: true }).first().click();
    await expect(page.getByText(CATALOGS.en.car.linkCopied)).toBeVisible();
    await previewPushToStart(page, "en");
    await privacyLink(page, "en").click();
    await expect(page).toHaveURL(/\/en\/privacy$/);
    await page.goBack();
    await expect(page.getByRole("button", { name: CATALOGS.en.car.share, exact: true }).first()).toBeVisible();
    await page.waitForTimeout(QUIET);
    expect(beacons()).toStrictEqual([]);
    expect(scripts).toStrictEqual([]);
    await expectProblems(page, problems);
  });

  test("sends no view from the 404 of a car the site showed", async ({ page }) => {
    const problems = await watchProblems(page);
    const beacons = watchBeacons(page);
    expect((await page.goto(`/en/cars/${await fixtures.copy("s01", "archived")}`))?.status()).toBe(404);
    await hydrated(page, "en");
    await page.waitForTimeout(QUIET);
    expect(beacons()).toStrictEqual([]);
    await expectProblems(page, problems);
  });
});

test("sends a page view's events once each, and a page's view in each page view (FR-47.6)", async ({ page }) => {
  const problems = await watchProblems(page);
  const [first, second] = LAB_CARS;
  const expectSent = watchSent(page);
  const press = async (name: string, times: number) => {
    for (let i = 0; i < times; i += 1) await page.getByRole("button", { name }).click();
  };

  await page.goto("/en/dev/analytics");
  await expectSent({ e: "car_view", c: first, l: "en" });
  await press("Spin", 3);
  await expectSent({ e: "sig_spin", c: first, l: "en" });

  // The next car's page, by a link: a page view of its own
  await page.getByRole("link", { name: "The second car" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Analytics lab, second car" })).toBeVisible();
  await expectSent({ e: "car_view", c: second, l: "en" });
  await press("Spin", 2);
  await expectSent({ e: "sig_spin", c: second, l: "en" });

  // Back to the first car's page, which Next.js may show as it kept it: a new page view all the same
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Analytics lab", exact: true })).toBeVisible();
  await expectSent({ e: "car_view", c: first, l: "en" });
  await press("Spin", 2);
  await expectSent({ e: "sig_spin", c: first, l: "en" });

  await page.waitForTimeout(QUIET);
  await expectSent();
  await expectProblems(page, problems);
});

test("sends nothing from the lab's pages with Global Privacy Control on, and loads nothing to (TC-47-3)", async ({
  page,
}) => {
  const problems = await watchProblems(page);
  await turnOnGpc(page);
  const beacons = watchBeacons(page);
  const scripts = watchBeaconScripts(page);
  await page.goto("/en/dev/analytics");
  await page.getByRole("button", { name: "Spin" }).click();
  await page.getByRole("link", { name: "The second car" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Analytics lab, second car" })).toBeVisible();
  await page.waitForTimeout(QUIET);
  expect(beacons()).toStrictEqual([]);
  expect(scripts).toStrictEqual([]);
  await expectProblems(page, problems);
});

test("sends an error nothing caught as UNCAUGHT, once for its page however often it's thrown (NFR-OBS-02)", async ({
  page,
}) => {
  const problems = await watchProblems(page);
  const beacons = watchBeacons(page);
  const errors = watchBeacons(page, "client_error");
  await page.goto("/en/dev/analytics");
  await expect.poll(() => beacons().length).toBe(1);
  for (let i = 0; i < 2; i += 1) await page.getByRole("button", { name: "Fail" }).click();
  const uncaught = { e: "client_error", l: "en", r: "/[locale]/[...rest]", x: "UNCAUGHT" };
  await expect.poll(errors).toStrictEqual([uncaught]);
  await page.waitForTimeout(QUIET);
  expect(errors()).toStrictEqual([uncaught]);
  await expectProblems(page, problems, [/The analytics lab's tap 1 failed/, /The analytics lab's tap 2 failed/]);
});
