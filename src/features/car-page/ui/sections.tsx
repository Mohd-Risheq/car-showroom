import type { ReactNode } from "react";
import { cn } from "@/lib/class-names";
import type { PublicCarDTO } from "@/lib/db/public-dto";
import type { UnitNames } from "@/lib/format/units";
import { hasText } from "@/lib/i18n/bilingual";
import type { AppLocale } from "@/lib/i18n/locales";
import type { CarControls } from "../server/contact-parts";
import { CarDescription } from "./description";
import { CarFeatures } from "./features";
import { InspectionReport, inspectionDeclared } from "./inspection-report";
import type { CarPageKey, Translate } from "./translate";

// The car page's sections under the stage (FR-09, DESIGN §7.2.3), in FR-09's order: the list each
// section's task adds its own entry to, in its place (BUILD-PLAN §5.1). Each section sits in a
// frame with its anchor, for the links on the page that go to it, and its heading (DESIGN §8.1).
// From 1440 px a reading section's heading stands beside what it shows, in the first 4 of 12
// columns, on the baseline of its first line (D-049). The frame is a plain section, not a landmark,
// so the page's landmarks stay §8.1's. A car without what a section shows has no frame for it at
// all (§7.2.3). The frames render on the server, with no script: a section with an interactive part
// loads it near the screen through nearViewport, which gives the section its line if that part
// fails in the browser.

/** The inspection section's anchor, which the teaser, the evidence strip and the home page link to */
export const INSPECTION_ID = "inspection";

/** What a section renders from: the car, its contact controls, and the page's language, unit names and copy */
export type SectionProps = {
  car: PublicCarDTO;
  /** The car's contact controls (FR-25), as FR-13.6's question */
  controls: CarControls;
  locale: AppLocale;
  names: UnitNames;
  t: Translate;
};

type CarSection = {
  /** The section's anchor */
  id: string;
  /** Its heading */
  title: CarPageKey;
  /** Whether the car has what the section shows */
  has: (car: PublicCarDTO) => boolean;
  /** Whether it is a reading section, whose heading stands beside what it shows from 1440 px */
  side: boolean;
  /** What the section shows under its heading */
  Content: (props: SectionProps) => ReactNode;
  /** What stands beside its heading, as the inspection's date, or nothing for this car */
  beside?: (props: SectionProps) => ReactNode;
};

export const CAR_SECTIONS: readonly CarSection[] = [
  // Every car's, as one without an inspection says it isn't published yet (FR-13.6)
  {
    id: INSPECTION_ID,
    title: "inspection.title",
    has: () => true,
    side: false,
    Content: InspectionReport,
    beside: inspectionDeclared,
  },
  {
    id: "features",
    title: "car.features.title",
    has: (car) => car.features.length > 0,
    side: true,
    Content: CarFeatures,
  },
  // In either language, as the page shows the other's where its own is missing (BR-28)
  {
    id: "description",
    title: "car.description.title",
    has: (car) => hasText(car.description),
    side: true,
    Content: CarDescription,
  },
];

type SectionFrameProps = {
  id: string;
  title: string;
  /** Whether its heading stands beside what it shows from 1440 px, as a reading section's does */
  side?: boolean;
  /** What stands beside its heading: at the end of its row, or under it on a reading section */
  beside?: ReactNode;
  children: ReactNode;
};

/** A section's frame: its anchor, its heading at the subhead step, and what it shows under it */
export function SectionFrame({ id, title, side = false, beside, children }: SectionFrameProps) {
  if (!side) {
    return (
      <section id={id} className="flex flex-col gap-8">
        <SectionHead title={title} side={false} beside={beside} />
        {children}
      </section>
    );
  }
  return (
    <section id={id} className="flex flex-col gap-8 xl:grid xl:grid-cols-12 xl:items-baseline xl:gap-x-gutter">
      <SectionHead title={title} side beside={beside} />
      <div className="xl:col-span-8">{children}</div>
    </section>
  );
}

type SectionHeadProps = Required<Pick<SectionFrameProps, "title" | "side">> & Pick<SectionFrameProps, "beside">;

/** The section's heading, and what stands beside it, in the first 4 columns on a reading section */
function SectionHead({ title, side, beside }: SectionHeadProps) {
  const alone = beside === undefined || beside === null;
  const heading = <h2 className={cn("type-subhead", side && alone && "xl:col-span-4")}>{title}</h2>;
  if (alone) return heading;
  return (
    <div
      className={
        side ? "flex flex-col gap-2 xl:col-span-4" : "flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2"
      }
    >
      {heading}
      {beside}
    </div>
  );
}

/** The sections the car has, each in its frame, in FR-09's order */
export function CarSections(props: SectionProps) {
  return CAR_SECTIONS.filter(({ has }) => has(props.car)).map(({ id, title, side, Content, beside }) => (
    <SectionFrame key={id} id={id} title={props.t(title)} side={side} beside={beside?.(props)}>
      <Content {...props} />
    </SectionFrame>
  ));
}
