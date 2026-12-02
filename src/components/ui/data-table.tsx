import type { ReactNode } from "react";
import { cn } from "@/lib/class-names";
import { ScrollFrame } from "./scroll-frame";

// A table on a reading page, as the privacy page's (DESIGN §7.2.9): a row of column headings, then
// rows that each start with a heading of their own. The text is the small step, each cell starts at
// its top, and rules in --line part the rows (DESIGN §3.5). The table stands at its own width,
// wider than the measure the page's words keep to (D-049): wider than a phone's screen, it scrolls
// in a frame of its own (D-041), and the rows' headings hold at its start, so each row keeps its
// name in view as the rest scrolls under it; a wider screen shows it whole. A table of three
// columns, as the inspection's mechanical items, is narrower at the least. A table may fill its
// column from 1440 px, past the measure, as the inspection's panels and mechanical items do side by
// side (DESIGN §7.2.3), its rows' headings each on one line from 768 px, where it has the room.
// Its frame may fade at its end while it scrolls on, over room the frame keeps there, which the
// table's least width takes in, so a fading table scrolls no sooner than one that doesn't; the
// table then stands as wide as its words need, up to its column's width. The label names the table
// as well as its frame, in a caption for screen readers, as the heading over it names it for the
// eye (TC-13-5).

type DataTableProps = {
  /** Names the frame for screen readers */
  label: string;
  /** The columns' headings, the first over the rows' own */
  head: readonly string[];
  /** Each row's cells, its heading first, one for each column */
  rows: readonly (readonly ReactNode[])[];
  /** A table of three columns, which needs less width than one of more before it scrolls */
  narrow?: boolean;
  /** A table that fills its column from 1440 px, its rows' headings each on one line from 768 px */
  stretch?: boolean;
  /**
   * A frame whose end fades into the page's ground while the table scrolls on (scroll-frame.tsx),
   * the table as wide as its words need, from its least width up to its column's
   */
  fade?: boolean;
};

const CELL = "py-3 pe-6 text-start align-top last:pe-0";
/** The rows' headings and the heading over them, opaque over the cells that scroll under them */
const HELD = "sticky start-0 w-table-head bg-bg";
/**
 * A table's least width, by its columns: a fading one's is less the room its frame keeps for the
 * fade, --spacing(6) (scroll-frame.tsx), so the two need no more than a table that doesn't fade
 */
const LEAST = {
  wide: { kept: "min-w-table", fading: "min-w-[calc(var(--container-table)-(--spacing(6)))]" },
  narrow: { kept: "min-w-table-narrow", fading: "min-w-[calc(var(--container-table-narrow)-(--spacing(6)))]" },
} as const;

export function DataTable({ label, head, rows, narrow = false, stretch = false, fade = false }: DataTableProps) {
  for (const row of rows) {
    if (row.length !== head.length) {
      throw new RangeError(`A row of "${label}" has ${row.length} cells for ${head.length} columns`);
    }
  }
  const held = cn(HELD, stretch && "md:w-auto md:whitespace-nowrap");
  // A fading frame's box fits the table and the room at its end, up to its column's width
  const width = fade ? "w-fit max-w-full" : "max-w-table";
  const least = LEAST[narrow ? "narrow" : "wide"][fade ? "fading" : "kept"];
  return (
    // The frame sets the small step, so the table's width is in its letters' ems
    <ScrollFrame
      label={label}
      fade={fade}
      className={cn("mt-6 type-small", width, stretch && "xl:w-auto xl:max-w-none")}
    >
      <table className={cn("w-full border-separate border-spacing-0", least)}>
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr>
            {head.map((heading, column) => (
              <th key={heading} scope="col" className={cn(CELL, "pt-0 font-medium text-meta", column === 0 && held)}>
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([heading, ...cells], row) => (
            <tr key={row}>
              <th scope="row" className={cn(CELL, held, "border-t border-line font-medium")}>
                {heading}
              </th>
              {cells.map((cell, column) => (
                <td key={column} className={cn(CELL, "border-t border-line")}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollFrame>
  );
}
