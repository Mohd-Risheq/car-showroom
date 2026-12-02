import { ArrowDownIcon } from "@phosphor-icons/react/ssr";
import type { PublicCarDTO } from "@/lib/db/public-dto";
import { pageSummary } from "./inspection-summary";
import { INSPECTION_ID } from "./sections";
import type { Translate } from "./translate";

// FR-09.6's teaser in the stage (DESIGN §7.2.3): BR-09's summary near the top of the page, and a
// link down to the inspection's section. No label stands beside it here, so a partial inspection's
// summary says so first (BR-07). A car without an inspection, or whose inspection has no summary,
// as while none of its items is known, has no teaser (DESIGN §10.3), and the evidence strip under
// it says what is missing.

type InspectionTeaserProps = { car: Pick<PublicCarDTO, "inspection" | "fuelType">; t: Translate };

export function InspectionTeaser({ car, t }: InspectionTeaserProps) {
  if (car.inspection === null) return null;
  const summary = pageSummary(car.inspection, car.fuelType, t, { prefix: true });
  if (summary === null) return null;
  return (
    <div className="flex flex-col items-start gap-1">
      <p className="type-body">{summary}</p>
      <a
        href={`#${INSPECTION_ID}`}
        className="pressable inline-flex min-h-11 items-center gap-2 type-body font-medium underline decoration-meta underline-offset-4 hover:decoration-ink"
      >
        {t("home.seeInspection")}
        <ArrowDownIcon aria-hidden="true" className="size-icon shrink-0" />
      </a>
    </div>
  );
}
