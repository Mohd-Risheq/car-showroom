import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DataTable } from "@/components/ui/data-table";
import { partOf } from "../../support/markup";

// The table of a reading page (src/components/ui/data-table.tsx): its frame has a name, each column
// and each row has its heading, and a row with a cell too many or too few stops the page's render,
// where it would otherwise put cells under the wrong headings.

const HEAD = ["Data", "Why", "Where"] as const;

describe("DataTable", () => {
  it("heads each column and each row, in a frame named for screen readers", () => {
    const markup = renderToStaticMarkup(
      <DataTable label="What the site keeps" head={HEAD} rows={[["Visit counts", "To learn", "The database"]]} />,
    );
    expect(markup).toMatch(/^<div [^>]*role="region" aria-label="What the site keeps" tabindex="0"/);
    expect(markup).toMatch(/(<th scope="col"[^>]*>\w+<\/th>){3}<\/tr><\/thead>/);
    expect(markup).toMatch(
      /<tr><th scope="row"[^>]*>Visit counts<\/th><td[^>]*>To learn<\/td><td[^>]*>The database<\/td><\/tr>/,
    );
  });

  it("fills its column from 1440 px where asked, its rows' headings each on one line from 768 px (DESIGN §7.2.3)", () => {
    const rows = [["Front left fender", "Repainted", "Hood"]] as const;
    const frameOf = (markup: string) =>
      partOf(markup, /<div role="region" aria-label="Body panels" tabindex="0" class="([^"]*)"/, "the frame").split(
        " ",
      );
    const heldOf = (markup: string) =>
      [...markup.matchAll(/<th scope="(?:col|row)" class="([^"]*)"/g)]
        .map(([, classes = ""]) => classes.split(" "))
        .filter((classes) => classes.includes("sticky"));
    const stretched = renderToStaticMarkup(<DataTable label="Body panels" head={HEAD} rows={rows} stretch />);
    expect(frameOf(stretched)).toEqual(expect.arrayContaining(["xl:w-auto", "xl:max-w-none"]));
    expect(heldOf(stretched)).toHaveLength(2);
    for (const held of heldOf(stretched))
      expect(held).toEqual(expect.arrayContaining(["md:w-auto", "md:whitespace-nowrap"]));
    // A table not asked to keeps to its measure, its rows' headings to their width
    const kept = renderToStaticMarkup(<DataTable label="Body panels" head={HEAD} rows={rows} />);
    expect(frameOf(kept)).toContain("max-w-table");
    expect(frameOf(kept)).not.toContain("xl:max-w-none");
    expect(frameOf(kept)).not.toContain("xl:w-auto");
    for (const held of heldOf(kept)) expect(held).not.toContain("md:w-auto");
  });

  it("fades its frame's end where asked, the frame keeping its name and its focus, the fade's room never making it scroll", () => {
    const markup = renderToStaticMarkup(
      <DataTable label="Mechanical" head={HEAD} rows={[["Chassis", "Sound", "None"]]} fade />,
    );
    expect(markup).toMatch(/^<div class="relative [^"]*"><div role="region" aria-label="Mechanical" tabindex="0"/);
    expect(markup).toMatch(/<\/table><\/div><span aria-hidden="true" class="scroll-fade [^"]*"><\/span><\/div>$/);
    // Its box as wide as the table's words need, and the room for the fade, up to its column's width
    const box = partOf(markup, /^<div class="([^"]*)"><div role="region"/, "the box").split(" ");
    expect(box).toEqual(expect.arrayContaining(["w-fit", "max-w-full"]));
    expect(box).not.toContain("max-w-table");
    // Asked to fill its column from 1440 px as well, the box does
    const stretched = renderToStaticMarkup(
      <DataTable label="Mechanical" head={HEAD} rows={[["Chassis", "Sound", "None"]]} stretch fade />,
    );
    expect(partOf(stretched, /^<div class="([^"]*)"><div role="region"/, "the box").split(" ")).toEqual(
      expect.arrayContaining(["w-fit", "max-w-full", "xl:w-auto", "xl:max-w-none"]),
    );
  });

  it("keeps the fade's room inside a fading table's least width, so the two scroll no sooner than a table that doesn't fade", () => {
    const leastOf = (markup: string) =>
      partOf(markup, /<table class="([^"]*)"/, "the table")
        .split(" ")
        .filter((name) => name.startsWith("min-w-"));
    const rows = [["Chassis", "Sound", "None"]] as const;
    const tableOf = (narrow: boolean, fade: boolean) =>
      renderToStaticMarkup(<DataTable label="Mechanical" head={HEAD} rows={rows} narrow={narrow} fade={fade} />);
    // The room is --spacing(6), the frame's end padding (scroll-frame.tsx)
    expect(leastOf(tableOf(false, true))).toStrictEqual(["min-w-[calc(var(--container-table)-(--spacing(6)))]"]);
    expect(leastOf(tableOf(true, true))).toStrictEqual(["min-w-[calc(var(--container-table-narrow)-(--spacing(6)))]"]);
    expect(leastOf(tableOf(false, false))).toStrictEqual(["min-w-table"]);
    expect(leastOf(tableOf(true, false))).toStrictEqual(["min-w-table-narrow"]);
  });

  it.each([
    ["too few", ["Visit counts", "To learn"]],
    ["too many", ["Visit counts", "To learn", "The database", "Indefinitely"]],
  ])("refuses a row with %s cells", (_, row) => {
    expect(() => renderToStaticMarkup(<DataTable label="What the site keeps" head={HEAD} rows={[row]} />)).toThrow(
      RangeError,
    );
  });
});
