import { textOf } from "./markup.ts";

// The inspection report as the server renders it (inspection-report.tsx): its opening, the label's
// words and the summary, neither where the report has no opening, as while none of its items is
// known (FR-13.5a); and a table's row, as its words read.

/** The report's opening: its label chip's words and its summary */
export function introOf(html: string): { label: string | undefined; summary: string | undefined } {
  const intro =
    /<div class="flex flex-col items-start gap-4 lg:col-span-5[^"]*">([\s\S]*?)<\/div>/.exec(html)?.[1] ?? "";
  const label = /<p class="whitespace-nowrap rounded-full[^"]*"><svg[\s\S]*?<\/svg>([^<]*)<\/p>/.exec(intro)?.[1];
  const summary = /<p class="type-lead">([^<]*)<\/p>/.exec(intro)?.[1];
  return { label, summary };
}

/** The words of the table row whose heading reads as given, its cells a space apart */
export function rowOf(html: string, heading: string): string {
  for (const [, row = ""] of html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const cells = [...row.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map(([, cell = ""]) => textOf(cell));
    if (cells[0] === heading) return cells.join(" ");
  }
  throw new Error(`No row headed ${heading}`);
}
