import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { resolveCarPage } from "@/features/car-page/server/build-car";
import { loadCarPageRows } from "@/features/car-page/server/car-queries";
import { InspectionReport } from "@/features/car-page/ui/inspection-report";
import { panelStateKey } from "@/features/inspection/domain/panel-words";
import { MECHANICAL_ITEMS } from "@/features/inspection/domain/summary";
import { publicDatabase } from "@/lib/db/client";
import type { MechState, PanelId, PanelState } from "@/lib/db/enums";
import type { MechanicalItem } from "@/lib/db/public-dto";
import * as schema from "@/lib/db/schema";
import { dealer } from "@/lib/db/schema";
import { type PublicRepo, publicRepo } from "@/lib/db/scoped-repo";
import { ROOT } from "../../scripts/checks/files.ts";
import type { SeedFiles } from "../../scripts/checks/seed-files.ts";
import { seedRows } from "../../scripts/checks/seed-rows.ts";
import { loadSeed } from "../../scripts/seed-loader.ts";
import { controlsFor } from "../support/car-contact.ts";
import { CATALOGS } from "../support/catalogs.ts";
import { pageCopy } from "../support/page-copy.ts";
import { introOf, rowOf } from "../support/report-markup.ts";
import { DEMO, loaded, seedFilesIn } from "../support/seed-loading.ts";
import { createThrowawayDatabase, type ThrowawayDatabase } from "../support/throwaway-database";

// T-21's Done-when, that every car the seed shows has a whole page: the committed seed, loaded as
// scripts/seed.ts loads it, and each of its cars read as its page reads it. A public car missing a
// fact its page reads would answer 404 with only a log line (public-rows.ts). And T-22's, that each
// car's inspection report is whole and honest: every panel and item as the record declares it, the
// label that 05-SEED-DATA's count of the items stated gives, all 16 in the tables, and a reading
// that contradicts its state shown beside it. Without seed-private's VINs, as CI loads it, since no
// page shows a seed car's VIN.

// SRS §16.1's test clock, a Sunday in Amman
const NOW = new Date("2026-10-18T12:00:00+03:00");

/** Each panel's state, by the panel */
const panelStates = (panels: readonly { readonly panelId: PanelId; readonly state: PanelState }[]) =>
  Object.fromEntries(panels.map(({ panelId, state }) => [panelId, state]));

/** Each mechanical item's state, by the item */
const itemStates = (items: Readonly<Record<MechanicalItem, { readonly state: MechState }>>) =>
  Object.fromEntries(MECHANICAL_ITEMS.map((item) => [item, items[item].state]));

/** The label 05-SEED-DATA's count of a record's items stated gives it (BR-07): none while none is */
function labelFor(stated: "complete" | { readonly filled: number }, locale: "ar" | "en"): string | undefined {
  if (stated === "complete") return CATALOGS[locale].card.inspected;
  return stated.filled === 0 ? undefined : CATALOGS[locale].card.partial;
}

let throwaway: ThrowawayDatabase | undefined;
let client: postgres.Sql | undefined;
let files: SeedFiles;
let dealerId: string;
let repo: PublicRepo;

beforeAll(async () => {
  files = { ...seedFilesIn(ROOT, NOW), vins: null };
  throwaway = await createThrowawayDatabase("t21_seed_pages");
  client = postgres(throwaway.directUrl, { max: 1, onnotice: () => {} });
  const database = drizzle({ client, schema });
  loaded(await loadSeed(database, files, NOW, DEMO));
  const [row] = await database
    .select({ id: dealer.id })
    .from(dealer)
    .where(eq(dealer.slug, files.settings.dealer.slug));
  if (row === undefined) throw new Error("The seed loaded no dealer");
  dealerId = row.id;
  repo = publicRepo(dealerId, publicDatabase(throwaway.url));
});

afterAll(async () => {
  await client?.end();
  await throwaway?.drop();
  vi.restoreAllMocks();
});

it("gives each car the seed publishes, reserves or has just sold its whole page, and its draft none", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  const { cars } = seedRows(files, NOW);
  const pages: Record<string, string> = {};
  for (const { car } of cars) {
    const { result } = resolveCarPage(dealerId, await loadCarPageRows(repo, car.slug), NOW);
    pages[car.seedKey] = `${car.status}: ${result.kind}`;
  }
  // The seed's sold cars were sold days ago, inside the dealer's window (05-SEED-DATA)
  const expected = cars.map(({ car }) => [
    car.seedKey,
    `${car.status}: ${car.status === "draft" ? "notFound" : "car"}`,
  ]);
  expect(pages).toStrictEqual(Object.fromEntries(expected));
  // As many pages as seed/cars.json has records that aren't drafts: the statuses above are the
  // seed's rows', so this count alone catches a public car the rows make a draft
  const recorded = files.cars.filter(({ status }) => status !== "draft");
  expect(recorded.length).toBeGreaterThan(0);
  expect(Object.values(pages).filter((page) => page.endsWith(": car"))).toHaveLength(recorded.length);
  expect(logged).not.toHaveBeenCalled();
});

it("gives each car the seed shows its inspection report, whole and as declared, in both languages", async () => {
  const { cars } = seedRows(files, NOW);
  const records = new Map(files.cars.map((record) => [record.seedKey, record.inspection]));
  const contradicted = new Set(files.expectations.contradictions.map(({ car, panel }) => `${car} ${panel}`));
  const shown: string[] = [];
  /** The panels read against their declared state that the loop checked */
  let checked = 0;
  for (const { car } of cars) {
    if (car.status === "draft") continue;
    const { result } = resolveCarPage(dealerId, await loadCarPageRows(repo, car.slug), NOW);
    if (result.kind !== "car") throw new Error(`${car.seedKey} has no page`);
    const { inspection } = result.car;
    const stated = files.expectations.cars[car.seedKey]?.inspection;
    const record = records.get(car.seedKey) ?? null;
    if (stated === "none") {
      expect(inspection, car.seedKey).toBeNull();
      continue;
    }
    if (stated === undefined || inspection === null || record === null)
      throw new Error(`${car.seedKey} lost its inspection`);
    expect(panelStates(inspection.panels), car.seedKey).toStrictEqual(panelStates(record.panels));
    expect(itemStates(inspection.mechanical), car.seedKey).toStrictEqual(itemStates(record.mechanical));
    expect(inspection.filled, car.seedKey).toBe(stated === "complete" ? 16 : stated.filled);
    // A reading against its declared state keeps both, the state and the reading's band (BR-08)
    const against = inspection.panels.filter(({ panelId }) => contradicted.has(`${car.seedKey} ${panelId}`));
    checked += against.length;
    for (const panel of against) {
      expect(panel.band === "factory", `${car.seedKey} ${panel.panelId}`).toBe(panel.state !== "original");
    }
    for (const locale of ["ar", "en"] as const) {
      const copy = pageCopy(locale);
      const controls = controlsFor(result.car, locale);
      const html = renderToStaticMarkup(createElement(InspectionReport, { car: result.car, controls, ...copy }));
      const { label, summary } = introOf(html);
      expect(label, `${car.seedKey} in ${locale}`).toBe(labelFor(stated, locale));
      expect(summary === undefined, `${car.seedKey} in ${locale}`).toBe(inspection.filled === 0);
      // The tables hold all 16 items, each a row of its own
      expect(html.match(/<th scope="row"/g), `${car.seedKey} in ${locale}`).toHaveLength(16);
      if (label !== CATALOGS[locale].card.inspected) expect(html).not.toContain(`>${CATALOGS[locale].card.inspected}<`);
      // And buyers see both in the panel table, the state's words and the band's beside the reading
      for (const { panelId, band, ...panel } of against) {
        if (band === null) throw new Error(`${car.seedKey} ${panelId} has no reading`);
        const row = rowOf(html, copy.t(`enum.panel_id.${panelId}`));
        expect(row, `${car.seedKey} ${panelId} in ${locale}`).toContain(copy.t(panelStateKey(panel)));
        expect(row, `${car.seedKey} ${panelId} in ${locale}`).toContain(copy.t(`inspection.band.${band}`));
      }
    }
    shown.push(car.seedKey);
  }
  // Every public car with a record, so the loop above saw each one, and each reading the seed declares
  // against its panel's state
  expect(shown).toHaveLength(
    files.cars.filter(({ status, inspection }) => status !== "draft" && inspection !== null).length,
  );
  expect(checked).toBe(contradicted.size);
});
