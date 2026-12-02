import { describe, expect, it } from "vitest";
import { inspectionSummary, itemWord, type SummarySource, summaryText } from "@/features/inspection/domain/summary";
import { type FuelType, MECH_STATES, type MechState, PANEL_IDS, type PanelId, type PanelState } from "@/lib/db/enums";
import type { AppLocale } from "@/lib/i18n/locales";
import { translator } from "../../support/page-copy";

// TC-13-1: BR-09's summary sentence, built from the counts in its order and written from the
// catalog in Arabic and English, with Arabic's dual and plural forms. The spec's own sentences are
// written out here as they stand in the SRS and DESIGN, so a change to the catalog or the builder
// that alters a word fails.

/** The 13 panels, each original unless stated */
function panels(states: Partial<Record<PanelId, PanelState>> = {}, rest: PanelState = "original") {
  return PANEL_IDS.map((panelId) => ({ panelId, state: states[panelId] ?? rest }));
}

/** The 13 panels with as many replaced, repainted and touched up, in PANEL_IDS order, the rest as given */
function counted(replaced: number, repainted: number, touchUps: number, rest: PanelState = "original") {
  const states: PanelState[] = [
    ...Array<PanelState>(replaced).fill("replaced"),
    ...Array<PanelState>(repainted).fill("repainted"),
    ...Array<PanelState>(touchUps).fill("touch_up"),
  ];
  return PANEL_IDS.map((panelId, place) => ({ panelId, state: states[place] ?? rest }));
}

/** The chassis, engine and gearbox */
const mech = (chassis: MechState, engine: MechState, gearbox: MechState) => ({
  chassis: { state: chassis },
  engine: { state: engine },
  gearbox: { state: gearbox },
});

/** The sentence a page in the language shows for the inspection, on a car of the fuel */
function sentence(source: SummarySource, locale: AppLocale, fuel: FuelType = "gasoline") {
  const summary = inspectionSummary(source, fuel);
  return summary === null ? null : summaryText(summary, translator(locale));
}

const ALL_SOUND = mech("sound", "sound", "sound");

describe("TC-13-1: the summary sentence, as the spec writes it", () => {
  it("reads BR-09's example in English and Arabic", () => {
    const source = { panels: counted(1, 2, 0), mechanical: mech("sound", "notes", "sound") };
    expect(sentence(source, "en")).toBe(
      "1 panel replaced, 2 panels repainted. Engine: notes. Chassis and gearbox sound.",
    );
    expect(sentence(source, "ar")).toBe(
      "قطعة واحدة مبدّلة، قطعتان مرشوشتان. المحرك (الماتور): ملاحظات. الهيكل (الشاصي) وناقل الحركة (الجير) بحالة سليمة.",
    );
  });

  it("reads FR-13's acceptance sentence for a repainted hood on a car otherwise original and sound", () => {
    const source = { panels: panels({ hood: "repainted" }), mechanical: ALL_SOUND };
    expect(sentence(source, "en")).toBe("1 panel repainted. Chassis, engine and gearbox sound.");
    expect(sentence(source, "ar")).toBe(
      "قطعة واحدة مرشوشة. الهيكل (الشاصي) والمحرك (الماتور) وناقل الحركة (الجير) بحالة سليمة.",
    );
  });

  it("hides nothing when everything is replaced and the engine has an issue (DESIGN §10.3)", () => {
    const source = { panels: panels({}, "replaced"), mechanical: mech("sound", "issue", "sound") };
    expect(sentence(source, "en")).toBe("13 panels replaced. Engine: issue. Chassis and gearbox sound.");
    expect(sentence(source, "ar")).toBe(
      "13 قطعة مبدّلة. المحرك (الماتور): مشكلة. الهيكل (الشاصي) وناقل الحركة (الجير) بحالة سليمة.",
    );
  });
});

describe("TC-13-1: the panels' counts", () => {
  it("lists replaced, then repainted, then touch-ups, with the language's own separator", () => {
    const source = { panels: counted(2, 2, 2), mechanical: ALL_SOUND };
    expect(sentence(source, "en")).toBe(
      "2 panels replaced, 2 panels repainted, 2 touch-ups. Chassis, engine and gearbox sound.",
    );
    expect(sentence(source, "ar")).toBe(
      "قطعتان مبدّلتان، قطعتان مرشوشتان، رشتان تجميليتان. الهيكل (الشاصي) والمحرك (الماتور) وناقل الحركة (الجير) بحالة سليمة.",
    );
  });

  it("takes Arabic's forms for one, two, a few and many", () => {
    const cases: [number, number, number, string][] = [
      [1, 0, 0, "قطعة واحدة مبدّلة."],
      [0, 1, 0, "قطعة واحدة مرشوشة."],
      [0, 0, 1, "رشة تجميلية واحدة."],
      [3, 4, 3, "3 قطع مبدّلة، 4 قطع مرشوشة، 3 رشات تجميلية."],
      [0, 10, 0, "10 قطع مرشوشة."],
      [0, 0, 11, "11 رشة تجميلية."],
      [13, 0, 0, "13 قطعة مبدّلة."],
      [0, 13, 0, "13 قطعة مرشوشة."],
      [0, 0, 13, "13 رشة تجميلية."],
    ];
    for (const [replaced, repainted, touchUps, expected] of cases) {
      const source = {
        panels: counted(replaced, repainted, touchUps),
        mechanical: mech("unknown", "unknown", "unknown"),
      };
      expect(sentence(source, "ar"), `${replaced} ${repainted} ${touchUps}`).toBe(`فحص جزئي: ${expected}`);
    }
  });

  it("takes English's singular and plural", () => {
    const source = { panels: counted(1, 1, 1), mechanical: ALL_SOUND };
    expect(sentence(source, "en")).toBe(
      "1 panel replaced, 1 panel repainted, 1 touch-up. Chassis, engine and gearbox sound.",
    );
    const many = { panels: counted(3, 5, 5), mechanical: ALL_SOUND };
    expect(sentence(many, "en")).toBe(
      "3 panels replaced, 5 panels repainted, 5 touch-ups. Chassis, engine and gearbox sound.",
    );
  });

  it("leaves a count of none out", () => {
    const source = { panels: counted(0, 0, 1), mechanical: ALL_SOUND };
    expect(sentence(source, "en")).toBe("1 touch-up. Chassis, engine and gearbox sound.");
    expect(sentence(source, "ar")).toBe(
      "رشة تجميلية واحدة. الهيكل (الشاصي) والمحرك (الماتور) وناقل الحركة (الجير) بحالة سليمة.",
    );
  });

  it("says every panel is in factory paint only when all 13 are original", () => {
    const source = { panels: panels(), mechanical: ALL_SOUND };
    expect(sentence(source, "en")).toBe("All panels in factory paint. Chassis, engine and gearbox sound.");
    expect(sentence(source, "ar")).toBe(
      "جميع القطع دهان وكالة. الهيكل (الشاصي) والمحرك (الماتور) وناقل الحركة (الجير) بحالة سليمة.",
    );
    // A panel the dealer hasn't stated may not be in factory paint, so the eleven original say nothing
    const partly = { panels: panels({ front_bumper: "unknown", rear_bumper: "unknown" }), mechanical: ALL_SOUND };
    expect(sentence(partly, "en")).toBe("Partial inspection: Chassis, engine and gearbox sound.");
  });
});

describe("TC-13-1: the mechanical items", () => {
  it("states an issue, then notes, a sentence each, in the order chassis, engine, gearbox", () => {
    const source = { panels: panels(), mechanical: mech("notes", "sound", "issue") };
    expect(sentence(source, "en")).toBe("All panels in factory paint. Gearbox: issue. Chassis: notes. Engine sound.");
    expect(sentence(source, "ar")).toBe(
      "جميع القطع دهان وكالة. ناقل الحركة (الجير): مشكلة. الهيكل (الشاصي): ملاحظات. المحرك (الماتور) بحالة سليمة.",
    );
    const two = { panels: panels(), mechanical: mech("issue", "notes", "issue") };
    expect(sentence(two, "en")).toBe("All panels in factory paint. Chassis: issue. Gearbox: issue. Engine: notes.");
  });

  it("names the two sound items of each pair", () => {
    const pairs: [MechState, MechState, MechState, string, string][] = [
      ["sound", "sound", "notes", "Chassis and engine sound.", "الهيكل (الشاصي) والمحرك (الماتور) بحالة سليمة."],
      ["notes", "sound", "sound", "Engine and gearbox sound.", "المحرك (الماتور) وناقل الحركة (الجير) بحالة سليمة."],
      ["sound", "notes", "sound", "Chassis and gearbox sound.", "الهيكل (الشاصي) وناقل الحركة (الجير) بحالة سليمة."],
    ];
    for (const [chassis, engine, gearbox, en, ar] of pairs) {
      const source = { panels: panels(), mechanical: mech(chassis, engine, gearbox) };
      expect(sentence(source, "en")?.endsWith(` ${en}`), en).toBe(true);
      expect(sentence(source, "ar")?.endsWith(` ${ar}`), ar).toBe(true);
    }
  });

  it("names the one sound item", () => {
    const ones: [MechState, MechState, MechState, string, string][] = [
      ["sound", "notes", "issue", "Chassis sound.", "الهيكل (الشاصي) بحالة سليمة."],
      ["notes", "sound", "issue", "Engine sound.", "المحرك (الماتور) بحالة سليمة."],
      ["notes", "issue", "sound", "Gearbox sound.", "ناقل الحركة (الجير) بحالة سليمة."],
    ];
    for (const [chassis, engine, gearbox, en, ar] of ones) {
      const source = { panels: panels(), mechanical: mech(chassis, engine, gearbox) };
      expect(sentence(source, "en")?.endsWith(` ${en}`), en).toBe(true);
      expect(sentence(source, "ar")?.endsWith(` ${ar}`), ar).toBe(true);
    }
  });

  it("leaves out an item the dealer hasn't stated", () => {
    const source = { panels: panels(), mechanical: mech("unknown", "sound", "sound") };
    expect(sentence(source, "en")).toBe("Partial inspection: All panels in factory paint. Engine and gearbox sound.");
    const none = { panels: panels({ hood: "touch_up" }), mechanical: mech("unknown", "unknown", "unknown") };
    expect(sentence(none, "en")).toBe("Partial inspection: 1 touch-up.");
  });
});

describe("FR-13.9: an electric car's motor", () => {
  it("is the engine's word on an electric car and on no other", () => {
    expect(itemWord("engine", "electric")).toBe("motor");
    for (const fuel of ["gasoline", "diesel", "hybrid", "mild_hybrid", "plugin_hybrid"] as const) {
      expect(itemWord("engine", fuel), fuel).toBe("engine");
    }
    expect(itemWord("chassis", "electric")).toBe("chassis");
    expect(itemWord("gearbox", "electric")).toBe("gearbox");
  });

  it("takes allSoundEv for an electric car whose items are all sound (TC-13-7)", () => {
    const source = { panels: panels(), mechanical: ALL_SOUND };
    expect(sentence(source, "en", "electric")).toBe("All panels in factory paint. Chassis, motor and gearbox sound.");
    expect(sentence(source, "ar", "electric")).toBe(
      "جميع القطع دهان وكالة. الهيكل (الشاصي) والمحرك الكهربائي وناقل الحركة (الجير) بحالة سليمة.",
    );
  });

  it("names the motor in each sentence that names the engine", () => {
    const cases: [MechState, MechState, MechState, string][] = [
      ["sound", "sound", "notes", "Gearbox: notes. Chassis and motor sound."],
      ["notes", "sound", "sound", "Chassis: notes. Motor and gearbox sound."],
      ["notes", "sound", "notes", "Chassis: notes. Gearbox: notes. Electric motor sound."],
      ["sound", "issue", "sound", "Electric motor: issue. Chassis and gearbox sound."],
    ];
    for (const [chassis, engine, gearbox, expected] of cases) {
      const source = { panels: panels(), mechanical: mech(chassis, engine, gearbox) };
      expect(sentence(source, "en", "electric")).toBe(`All panels in factory paint. ${expected}`);
    }
    const arabic = { panels: panels(), mechanical: mech("sound", "issue", "sound") };
    expect(sentence(arabic, "ar", "electric")).toBe(
      "جميع القطع دهان وكالة. المحرك الكهربائي: مشكلة. الهيكل (الشاصي) وناقل الحركة (الجير) بحالة سليمة.",
    );
  });
});

describe("BR-09 step 7: a partial inspection", () => {
  it("starts with the prefix while some of the 16 items are known and some aren't", () => {
    const noPanels = { panels: panels({}, "unknown"), mechanical: mech("sound", "notes", "sound") };
    expect(sentence(noPanels, "en")).toBe("Partial inspection: Engine: notes. Chassis and gearbox sound.");
    expect(sentence(noPanels, "ar")).toBe(
      "فحص جزئي: المحرك (الماتور): ملاحظات. الهيكل (الشاصي) وناقل الحركة (الجير) بحالة سليمة.",
    );
    const original = { panels: panels(), mechanical: mech("unknown", "unknown", "unknown") };
    expect(sentence(original, "en")).toBe("Partial inspection: All panels in factory paint.");
    expect(sentence(original, "ar")).toBe("فحص جزئي: جميع القطع دهان وكالة.");
  });

  it("starts with the prefix even when a single item is unknown", () => {
    const door = { panels: panels({ door_front_left: "unknown" }), mechanical: ALL_SOUND };
    expect(sentence(door, "en")).toBe("Partial inspection: Chassis, engine and gearbox sound.");
  });

  it("gives the body alone where the page shows the label beside it (FR-13.5)", () => {
    const source = { panels: panels({ hood: "unknown", roof: "repainted" }), mechanical: ALL_SOUND };
    const summary = inspectionSummary(source, "gasoline");
    expect(summary?.partial).toBe(true);
    if (summary === null) throw new Error("No summary");
    expect(summaryText(summary, translator("en"), { prefix: false })).toBe(
      "1 panel repainted. Chassis, engine and gearbox sound.",
    );
    expect(summaryText(summary, translator("en"))).toBe(
      "Partial inspection: 1 panel repainted. Chassis, engine and gearbox sound.",
    );
  });

  it("has no sentence when none of the 16 items is known", () => {
    const source = { panels: panels({}, "unknown"), mechanical: mech("unknown", "unknown", "unknown") };
    expect(inspectionSummary(source, "gasoline")).toBeNull();
  });

  it("has none, and no prefix alone, while what is known is some panels original and nothing else", () => {
    for (const original of [1, 7, 12]) {
      const unknown = Object.fromEntries(PANEL_IDS.slice(original).map((panel) => [panel, "unknown" as const]));
      const source = { panels: panels(unknown), mechanical: mech("unknown", "unknown", "unknown") };
      expect(inspectionSummary(source, "gasoline"), `${original} original`).toBeNull();
    }
  });
});

describe("BR-09: a sentence or none", () => {
  it("says something wherever it has a summary, for every mix of original and unknown panels", () => {
    const t = translator("en");
    for (let original = 0; original <= PANEL_IDS.length; original += 1) {
      const unknown = Object.fromEntries(PANEL_IDS.slice(original).map((panel) => [panel, "unknown" as const]));
      for (const chassis of MECH_STATES) {
        for (const engine of MECH_STATES) {
          for (const gearbox of MECH_STATES) {
            const summary = inspectionSummary(
              { panels: panels(unknown), mechanical: mech(chassis, engine, gearbox) },
              "gasoline",
            );
            if (summary === null) continue;
            const label = `${original} original ${chassis} ${engine} ${gearbox}`;
            expect(summary.sentences.length, label).toBeGreaterThan(0);
            expect(summaryText(summary, t), label).toMatch(/\.$/);
          }
        }
      }
    }
  });
});

describe("BR-09: the sentence never hides a replaced panel or a mechanical issue", () => {
  it("names each replaced panel's count and each issue in every combination", () => {
    const t = translator("en");
    for (const replaced of [0, 1, 2, 13]) {
      for (const touchUps of [0, 1]) {
        if (replaced + touchUps > PANEL_IDS.length) continue;
        for (const chassis of MECH_STATES) {
          for (const engine of MECH_STATES) {
            for (const gearbox of MECH_STATES) {
              const source = {
                panels: counted(replaced, 0, touchUps, "unknown"),
                mechanical: mech(chassis, engine, gearbox),
              };
              const summary = inspectionSummary(source, "gasoline");
              const text = summary === null ? "" : summaryText(summary, t);
              const label = `${replaced} ${touchUps} ${chassis} ${engine} ${gearbox}`;
              if (replaced > 0) expect(text, label).toContain(t("inspection.summary.replaced", { count: replaced }));
              for (const [item, state] of Object.entries({ chassis, engine, gearbox })) {
                if (state === "issue") expect(text, label).toContain(t("inspection.summary.mech", { item, state }));
              }
              expect(text, label).not.toMatch(/\b0 /);
            }
          }
        }
      }
    }
  });
});
