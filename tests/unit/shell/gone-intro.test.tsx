import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GoneIntro } from "@/features/shell/ui/gone-intro";
import en from "../../../messages/en.json";
import { CATALOGS } from "../../support/catalogs";

// A 404 view's heading as the server renders it (DESIGN §7.2.11): a car the site showed is no longer
// listed, with Find a similar car under it, and any other slug or path has the site's 404 heading and
// line. What the browser shows after the swap is tests/e2e/car-page.spec.ts's.

const labels = (locale: "ar" | "en") => ({
  notFound: CATALOGS[locale].errors.notFound.title,
  notFoundBody: CATALOGS[locale].errors.notFound.body,
  carGone: CATALOGS[locale].errors.carGone,
  findSimilar: CATALOGS[locale].car.findSimilar,
});

/** The markup's text, with React's escapes read back */
const text = (markup: string) =>
  markup
    .replace(/<[^>]*>/g, "|")
    .split("|")
    .filter(Boolean)
    .map((part) => part.replaceAll("&#x27;", "'").replaceAll("&amp;", "&").replaceAll("&quot;", '"'));

describe("a 404's heading", () => {
  it("says a car that was here is no longer listed, and leads to cars like it", () => {
    for (const locale of ["ar", "en"] as const) {
      const similar = `/${locale}/cars?body=suv` as const;
      const markup = renderToStaticMarkup(<GoneIntro similar={similar} labels={labels(locale)} />);
      expect(markup).toMatch(/<h1[^>]*>[^<]*<\/h1>/);
      expect(text(markup), locale).toStrictEqual([CATALOGS[locale].errors.carGone, CATALOGS[locale].car.findSimilar]);
      expect(markup).toContain(`href="/${locale}/cars?body=suv"`);
    }
  });

  it("is the site's 404 heading and line for a car that never was here", () => {
    const markup = renderToStaticMarkup(<GoneIntro similar={null} labels={labels("en")} />);
    expect(text(markup)).toStrictEqual([en.errors.notFound.title, en.errors.notFound.body]);
    expect(markup).not.toContain("<a ");
  });

  it("is the site's until the browser reads what the page's view noted", () => {
    const markup = renderToStaticMarkup(<GoneIntro labels={labels("en")} />);
    expect(text(markup)).toStrictEqual([en.errors.notFound.title, en.errors.notFound.body]);
  });
});
