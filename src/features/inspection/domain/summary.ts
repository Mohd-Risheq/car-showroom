import type { FuelType, MechState, PanelState } from "@/lib/db/enums";
import type { MechanicalItem } from "@/lib/db/public-dto";
import { INSPECTION_ITEMS, inspectionFilled } from "./completeness";

// BR-09: the inspection's summary sentence, built from its counts in BR-09's order and written from
// the catalog in either language, so the car page, its metadata (T-27) and the cars API (T-44)
// each say the same. First the panels that aren't original, replaced, then repainted, then
// touch-ups, each count a part of one list ended with a full stop; or, when all 13 panels are
// original, allOriginal in their place, and nothing when some are original and the rest unknown,
// as a panel the dealer hasn't stated may not be in factory paint. Then a sentence for each
// mechanical item with an issue, then each with notes, in FR-13's order: chassis, engine, gearbox.
// Then the sound items, all three, two or one. A count of none and an unknown item are left out,
// so the sentence never hides a replaced panel or an issue. While some of the 16 items are known
// and some aren't, partialPrefix opens it (BR-07). Where what is known says nothing, with none of
// the items known, or some panels original and nothing else, there is no summary, so the prefix
// never stands alone. An electric car's engine is its motor (FR-13.9).

/** What of an inspection its summary is built from: the states of its 13 panels and 3 items */
export type SummarySource = {
  readonly panels: readonly { readonly state: PanelState }[];
  readonly mechanical: Readonly<Record<MechanicalItem, { readonly state: MechState }>>;
};

/** A mechanical item as the catalog names it: an electric car's engine is its motor (FR-13.9) */
export type ItemWord = "chassis" | "engine" | "motor" | "gearbox";

/** Two sound items, named in FR-13's order, which summary.soundTwo selects on */
type SoundPair = "chassis_engine" | "chassis_motor" | "engine_gearbox" | "motor_gearbox" | "chassis_gearbox";

/** A count of panels in a state, as the catalog's plural message writes it */
type CountPart = {
  readonly key: "inspection.summary.replaced" | "inspection.summary.repainted" | "inspection.summary.touchUps";
  readonly values: { readonly count: number };
};

/** A whole sentence, as the catalog's message writes it with its full stop */
type SentencePart =
  | { readonly key: "inspection.summary.allOriginal" | "inspection.allSound" | "inspection.allSoundEv" }
  | {
      readonly key: "inspection.summary.mech";
      readonly values: { readonly item: ItemWord; readonly state: "issue" | "notes" };
    }
  | { readonly key: "inspection.summary.soundTwo"; readonly values: { readonly pair: SoundPair } }
  | { readonly key: "inspection.summary.soundOne"; readonly values: { readonly item: ItemWord } };

/** One of the summary's sentences: the panels' counts as a list, or a sentence of its own */
type Sentence = { readonly list: readonly CountPart[] } | SentencePart;

export type InspectionSummary = {
  /** BR-07: some of the 16 items aren't known, so the sentence opens with partialPrefix */
  readonly partial: boolean;
  /** Its sentences in BR-09's order */
  readonly sentences: readonly Sentence[];
};

/** The catalog's messages the summary is written with */
export type SummaryKey = CountPart["key"] | SentencePart["key"] | "inspection.summary.partialPrefix" | "filters.list";

/** A translator over the catalog's summary messages, as the page's or the server's gives them */
export type SummaryTranslate = (key: SummaryKey, values?: Record<string, string | number>) => string;

/** The order FR-13 names the mechanical items in, which the sentences, chips and table follow */
export const MECHANICAL_ITEMS: readonly MechanicalItem[] = ["chassis", "engine", "gearbox"];

/** The panel states BR-09 counts, in its order, with their messages */
const COUNTED: readonly (readonly [PanelState, CountPart["key"]])[] = [
  ["replaced", "inspection.summary.replaced"],
  ["repainted", "inspection.summary.repainted"],
  ["touch_up", "inspection.summary.touchUps"],
];

/** A mechanical item's word on a car of the fuel: an electric car's engine is its motor (FR-13.9) */
export function itemWord(item: MechanicalItem, fuel: FuelType): ItemWord {
  return item === "engine" && fuel === "electric" ? "motor" : item;
}

/** The panels' sentence: their counts in BR-09's order, every panel original, or none */
function panelSentence(states: readonly PanelState[]): Sentence | null {
  if (states.every((state) => state === "original")) return { key: "inspection.summary.allOriginal" };
  const list = COUNTED.map(([state, key]) => ({ key, values: { count: states.filter((s) => s === state).length } }));
  const counted = list.filter(({ values }) => values.count > 0);
  return counted.length > 0 ? { list: counted } : null;
}

/** The sound items' sentence: all three, a pair or one, in FR-13's order */
function soundSentence(sound: readonly ItemWord[], electric: boolean): Sentence | null {
  const [first, second] = sound;
  if (sound.length === MECHANICAL_ITEMS.length)
    return { key: electric ? "inspection.allSoundEv" : "inspection.allSound" };
  if (first !== undefined && second !== undefined) {
    return { key: "inspection.summary.soundTwo", values: { pair: `${first}_${second}` as SoundPair } };
  }
  return first === undefined ? null : { key: "inspection.summary.soundOne", values: { item: first } };
}

/** BR-09's summary of the inspection on a car of the fuel, or null when what is known says nothing */
export function inspectionSummary({ panels, mechanical }: SummarySource, fuel: FuelType): InspectionSummary | null {
  const panelStates = panels.map(({ state }) => state);
  const itemsIn = (state: MechState) =>
    MECHANICAL_ITEMS.filter((item) => mechanical[item].state === state).map((item) => itemWord(item, fuel));
  const stated = (state: "issue" | "notes"): Sentence[] =>
    itemsIn(state).map((item) => ({ key: "inspection.summary.mech", values: { item, state } }));
  const sentences = [
    panelSentence(panelStates),
    ...stated("issue"),
    ...stated("notes"),
    soundSentence(itemsIn("sound"), fuel === "electric"),
  ].filter((sentence) => sentence !== null);
  if (sentences.length === 0) return null;
  const known = inspectionFilled([...panelStates, ...MECHANICAL_ITEMS.map((item) => mechanical[item].state)]);
  return { partial: known < INSPECTION_ITEMS, sentences };
}

/**
 * The summary in the translator's language: its sentences a space apart, the panels' counts joined
 * by the language's list separator ("، " in Arabic, filters.list) and ended with a full stop, opened
 * with partialPrefix where it is partial, unless the page shows its label beside it (FR-13.5)
 */
export function summaryText(summary: InspectionSummary, t: SummaryTranslate, { prefix = true } = {}): string {
  const written = summary.sentences.map((sentence) => {
    if (!("list" in sentence)) return "values" in sentence ? t(sentence.key, sentence.values) : t(sentence.key);
    const [first, ...rest] = sentence.list.map(({ key, values }) => t(key, values));
    return `${rest.reduce((list, item) => t("filters.list", { list, item }), first ?? "")}.`;
  });
  const body = written.join(" ");
  return prefix && summary.partial ? `${t("inspection.summary.partialPrefix")} ${body}` : body;
}
