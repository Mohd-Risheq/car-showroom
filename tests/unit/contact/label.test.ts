import { describe, expect, it } from "vitest";
import { labelLines } from "@/features/contact/domain/label";
import ar from "../../../messages/ar.json";
import en from "../../../messages/en.json";

// Push to Start's label on two lines in a narrow bar (DESIGN §5.8, B5): the words part where the
// longer line comes out shortest, the earlier break where two tie, at a space alone

describe("labelLines", () => {
  it("parts the catalog's labels where the longer line is shortest", () => {
    expect(labelLines(en.contact.cta)).toStrictEqual(["Message on", "WhatsApp"]);
    // على stays with its noun: the two breaks tie, and the earlier wins
    expect(labelLines(ar.contact.cta)).toStrictEqual(["راسلنا", "على واتساب"]);
    expect(labelLines(en.visit.title)).toStrictEqual(["Visit", "us"]);
  });

  it("keeps a label of one word whole", () => {
    for (const label of [en.contact.call, ar.contact.call, ar.visit.title]) {
      expect(labelLines(label)).toStrictEqual([label]);
    }
  });

  it("takes the earlier of two breaks that tie, and the later where it is shorter", () => {
    expect(labelLines("aa bb cc")).toStrictEqual(["aa", "bb cc"]);
    expect(labelLines("aaaa bb cc")).toStrictEqual(["aaaa", "bb cc"]);
    expect(labelLines("aa bb cccc")).toStrictEqual(["aa bb", "cccc"]);
  });

  it("parts words at a space alone, never at a no-break space", () => {
    const joined = `7${String.fromCodePoint(0xa0)}days`;
    expect(labelLines(`in ${joined}`)).toStrictEqual(["in", joined]);
    expect(labelLines(joined)).toStrictEqual([joined]);
  });
});
