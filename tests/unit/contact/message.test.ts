import { describe, expect, it } from "vitest";
import { composeMessage, frameOf, type Placeholder } from "@/features/contact/domain/message";
import { carTitle } from "@/lib/format/car-title";
import { LOCALES } from "@/lib/i18n/locales";
import { NO_BREAK_SPACE, POP_DIRECTIONAL_ISOLATE } from "../../support/marks";
import { translator } from "../../support/page-copy";

// BR-13's messages: a catalog template in the page's language with the car's values in its
// placeholders, at most 1,000 UTF-16 units, past which the free text is cut at a word boundary and
// the reference and the page's address are kept whole (TC-25-3)

/** BR-13's limit in UTF-16 units, spelled out so the tests hold the module to it */
const LIMIT = 1000;

const ELLIPSIS = "…";
const t = { ar: translator("ar"), en: translator("en") };

/** The catalog's contact templates and the values each takes */
const TEMPLATES = {
  "contact.whatsapp.template": ["title", "price", "ref", "url"],
  "contact.whatsapp.question": ["title", "price", "ref", "question", "url"],
  "contact.waitlist.template": ["title", "ref", "url"],
  "contact.viewing.template": ["title", "ref", "slot", "url"],
  "contact.wanted.template": ["filters"],
} as const satisfies Record<string, readonly Placeholder[]>;

const VALUES = {
  title: carTitle({ modelYear: 2021, make: "Toyota", model: "Corolla", trim: "Hybrid" }),
  price: "14,500 JOD",
  ref: "MU-24Q7",
  url: "https://muftah.example/en/cars/2021-toyota-corolla-hybrid-mu-24q7",
  slot: "Saturday 24 Oct, 17:00",
  question: "What's the inspection result?",
  filters: "Toyota, Kia, under 15,000 JOD",
} as const satisfies Record<Placeholder, string>;

const question = frameOf((values) => t.en("contact.whatsapp.question", values), TEMPLATES["contact.whatsapp.question"]);
const wanted = frameOf((values) => t.en("contact.wanted.template", values), TEMPLATES["contact.wanted.template"]);

/** Words of four letters, cut to the length */
const words = (length: number) => "word ".repeat(Math.ceil(length / 5)).slice(0, length);

/** The part of the message between two of its template's words */
const between = (message: string, before: string, after: string) => message.split(before)[1]?.split(after)[0];

describe("frameOf", () => {
  it("splits a template at its values, in the order its text holds them", () => {
    expect(frameOf(({ title, ref }) => `${ref}: ${title}`, ["title", "ref"])).toStrictEqual({
      text: ["", ": ", ""],
      names: ["ref", "title"],
    });
    expect(question.names).toStrictEqual(["title", "price", "ref", "question", "url"]);
  });

  it("refuses a template that leaves out a value, holds one twice or holds a private-use character", () => {
    const stray = String.fromCodePoint(0xe005);
    expect(() => frameOf(({ title }) => `${title}.`, ["title", "ref"])).toThrow(Error);
    expect(() => frameOf(({ title }) => `${title} ${title}`, ["title", "ref"])).toThrow(Error);
    expect(() => frameOf(({ title }) => `${title} ${stray}`, ["title"])).toThrow(Error);
    // In a missing value's place, where the text has as many parts as the values ask for
    expect(() => frameOf(({ title }) => `${title} ${stray}`, ["title", "ref"])).toThrow(Error);
  });
});

describe("composeMessage", () => {
  it.each(LOCALES.flatMap((locale) => Object.keys(TEMPLATES).map((key) => [locale, key] as const)))(
    "writes the %s %s as the catalog does",
    (locale, key) => {
      const names: readonly Placeholder[] = TEMPLATES[key as keyof typeof TEMPLATES];
      const frame = frameOf((values) => t[locale](key as keyof typeof TEMPLATES, values), names);
      expect(composeMessage(frame, VALUES)).toBe(t[locale](key as keyof typeof TEMPLATES, VALUES));
    },
  );

  it("cuts a long title at a word boundary and keeps the reference and the address whole (TC-25-3)", () => {
    const frame = frameOf(
      (values) => t.ar("contact.whatsapp.template", values),
      TEMPLATES["contact.whatsapp.template"],
    );
    const trim = Array.from({ length: 150 }, (_, index) => `Edition${index}`).join(" ");
    const title = carTitle({ modelYear: 2021, make: "تويوتا", model: "كورولا", trim });
    const message = composeMessage(frame, { ...VALUES, title });

    expect(message.length).toBeLessThanOrEqual(LIMIT);
    expect(message.length).toBeGreaterThan(LIMIT - "Edition149 ".length - 2);
    expect(message.endsWith(`رقم الإعلان ${VALUES.ref}.\n${VALUES.url}`)).toBe(true);
    // The cut falls inside the trim's isolate, which closes before the ellipsis
    const kept = between(message, "عن سيارة ", " المعروضة") ?? "";
    expect(kept.endsWith(`${POP_DIRECTIONAL_ISOLATE}${ELLIPSIS}`)).toBe(true);
    const head = kept.slice(0, -2);
    expect(title.startsWith(head)).toBe(true);
    expect(title[head.length]).toBe(" ");
  });

  it("keeps a message of 1,000 units whole, and cuts one of 1,001", () => {
    const fixed = composeMessage(question, { ...VALUES, title: "" }).length;
    const whole = composeMessage(question, { ...VALUES, title: words(LIMIT - fixed) });
    expect(whole).toBe(t.en("contact.whatsapp.question", { ...VALUES, title: words(LIMIT - fixed) }));
    expect(whole).toHaveLength(LIMIT);

    const cut = composeMessage(question, { ...VALUES, title: words(LIMIT - fixed + 1) });
    expect(cut.length).toBeLessThanOrEqual(LIMIT);
    expect(between(cut, "about the ", " listed at")).toMatch(/^(?:word )*word…$/);

    // A word whose ellipsis ends on the limit's last unit stays
    const exact = composeMessage(question, { ...VALUES, title: `${"x".repeat(LIMIT - fixed - 1)} y` });
    expect(exact).toHaveLength(LIMIT);
  });

  it("counts the limit in UTF-16 units, a string's length, where a character outside the BMP takes two", () => {
    // A word of two double-struck capital As, of the mathematical letters, each two units
    const word = String.fromCodePoint(0x1d538).repeat(2);
    const room = LIMIT - composeMessage(question, { ...VALUES, title: "" }).length;
    const title = Array.from({ length: Math.ceil(room / 4) }, () => word).join(" ");
    // Fewer characters than the room left for the title, but more units
    expect([...title].length).toBeLessThan(room);
    expect(title.length).toBeGreaterThan(room);

    const message = composeMessage(question, { ...VALUES, title });
    expect(message.length).toBeLessThanOrEqual(LIMIT);
    expect(message.length).toBeGreaterThan(LIMIT - `${word} `.length - 1);
    expect(between(message, "about the ", " listed at")).toMatch(new RegExp(`^(?:${word} )*${word}${ELLIPSIS}$`, "u"));
  });

  it("cuts the title first, and the question once the title is down to its ellipsis", () => {
    const asked = `${words(398)}?`;
    const titleCut = composeMessage(question, { ...VALUES, title: words(700), question: asked });
    expect(between(titleCut, "about the ", " listed at")).toMatch(/^(?:word )+word…$/);
    expect(titleCut).toContain(`\n${asked}\n`);

    const bothCut = composeMessage(question, { ...VALUES, title: words(200), question: words(1200) });
    expect(bothCut.length).toBeLessThanOrEqual(LIMIT);
    expect(between(bothCut, "about the ", " listed at")).toBe(ELLIPSIS);
    expect(between(bothCut, `${VALUES.ref}.\n`, `\n${VALUES.url}`)).toMatch(/^(?:word )+word…$/);
  });

  it("cuts the title first wherever the template puts it", () => {
    const asking = frameOf(({ question, title }) => `${question}\n${title}`, ["title", "question"]);
    const message = composeMessage(asking, { question: words(600), title: words(600) });
    expect(message.split("\n")).toStrictEqual([words(600), expect.stringMatching(/^(?:word )+word…$/)]);
  });

  it("leaves free text too short to cut as it is, and cuts the next", () => {
    const message = composeMessage(question, { ...VALUES, title: "", question: words(1200) });
    expect(message).toContain("about the  listed at");
    expect(message.length).toBeLessThanOrEqual(LIMIT);
  });

  it("cuts at a space and never at a no-break space, which joins its words", () => {
    const filters = `${"x".repeat(500)}${NO_BREAK_SPACE}${"y".repeat(600)}`;
    expect(composeMessage(wanted, { filters })).toBe(t.en("contact.wanted.template", { filters: ELLIPSIS }));
  });

  it("refuses a message whose fixed parts alone run past the limit", () => {
    const url = `https://muftah.example/${"a".repeat(LIMIT)}`;
    expect(() => composeMessage(question, { ...VALUES, url })).toThrow(RangeError);
  });
});
