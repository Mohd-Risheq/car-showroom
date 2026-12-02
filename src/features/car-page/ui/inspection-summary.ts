import { inspectionSummary, summaryText } from "@/features/inspection/domain/summary";
import type { FuelType } from "@/lib/db/enums";
import type { PublicInspection } from "@/lib/db/public-dto";
import { NO_BREAK_SPACE } from "@/lib/format/units";
import type { Translate } from "./translate";

// BR-09's summary as the car page shows it, in the stage's teaser and at the top of the report
// (FR-09.6, FR-13.3): each figure held to the word after it, so no line ends on a number cut off
// from what it counts (D-051). The report shows its label beside it, so its summary has no prefix.

/** The summary on the page, or null when what the inspection knows says nothing (summary.ts) */
export function pageSummary(
  inspection: PublicInspection,
  fuel: FuelType,
  t: Translate,
  { prefix }: { prefix: boolean },
): string | null {
  const summary = inspectionSummary(inspection, fuel);
  if (summary === null) return null;
  return summaryText(summary, t, { prefix }).replaceAll(/(\p{Nd}) /gu, `$1${NO_BREAK_SPACE}`);
}
