import { ArrowUpRightIcon, ClipboardTextIcon, InfoIcon, WhatsappLogoIcon } from "@phosphor-icons/react/ssr";
import type { ReactNode } from "react";
import { buttonClasses } from "@/components/ui/button-classes";
import { FILLED_CHIP } from "@/components/ui/chip-classes";
import { DataTable } from "@/components/ui/data-table";
import { Figures } from "@/components/ui/figures";
import { Quantity } from "@/components/ui/quantity";
import { ContactControl } from "@/features/contact/ui/contact-control";
import { inspectionLabel } from "@/features/inspection/domain/completeness";
import { LANDING_ORDER } from "@/features/inspection/domain/landing";
import { panelCounts } from "@/features/inspection/domain/panel-counts";
import { itemWord, MECHANICAL_ITEMS } from "@/features/inspection/domain/summary";
import { MECH_INK, PANEL_INK, StateGlyph, StateSprite, StateSwatch } from "@/features/inspection/ui/state-icons";
import { cn } from "@/lib/class-names";
import { type FuelType, type MechState, PANEL_STATES, type PanelId, type PanelState } from "@/lib/db/enums";
import type { PublicCarDTO, PublicInspection } from "@/lib/db/public-dto";
import { formatDate } from "@/lib/format/dates";
import { formatNumber } from "@/lib/format/numbers";
import type { UnitNames } from "@/lib/format/units";
import { isolateScripts } from "@/lib/i18n/bidi";
import { type LocalizedText, textIn } from "@/lib/i18n/bilingual";
import { type AppLocale, directionOf } from "@/lib/i18n/locales";
import type { LabelledAction } from "../server/contact-parts";
import { galleryPhotos, viewerWords } from "./car-gallery";
import { CloseupLink } from "./closeup-link";
import { InspectionDiagram } from "./inspection-diagram";
import type { InspectionEnhanceProps } from "./inspection-enhance";
import { InspectionIsland } from "./inspection-island";
import { type PanelWords, panelWords } from "./inspection-panels";
import { pageSummary } from "./inspection-summary";
import type { GalleryPhoto } from "./photo-gallery";
import type { SectionProps } from "./sections";
import type { Translate } from "./translate";

// FR-13's section (DESIGN §5.2, §7.2.3): the inspection the dealer declared, as the server renders
// it, whole with no script. Its label and BR-09's summary open it (FR-13.3), then the diagram, and
// beside the diagram from 1024 px the report's column: a key of the states with how many panels
// are in each, the mechanical items as chips, and where the inspection was done, with its official
// report (FR-13.4). The tables say all of it again in words (FR-13.2), the panels in the landing
// order, front to rear, and from 1440 px the mechanical table and the advisory (FR-13.7) stand
// beside the panels'. The date the dealer declared it stands beside the section's heading. A car
// without an inspection says it isn't published yet, in a dashed box, the page's mark of what is
// missing, with the question that asks the dealer for it where the car's contact leads to WhatsApp
// (FR-13.6). The diagram's island loads near the screen and adds to the diagram without taking its
// place (inspection-island.tsx).

/** The diagram's id, which its parts' ids start with */
const DIAGRAM = "inspection-diagram";
/** The id of the sprite of the states' icons and swatches */
const SPRITE = "inspection-states";

/** FR-13's section: the car's inspection, or a line saying it isn't published yet (FR-13.6) */
export function InspectionReport({ car, controls, locale, names, t }: SectionProps) {
  const { inspection } = car;
  if (inspection === null) return <NotPublished question={controls.inspection} t={t} />;
  const words = panelWords(inspection, galleryPhotos(car, locale, t), locale, t);
  const report = reportPhoto(inspection.report, t("inspection.title"));
  const intro = <Intro inspection={inspection} fuel={car.fuelType} t={t} />;
  // With no item known there's no label and no summary, so the report's column starts at the top
  const introduced = inspection.filled > 0;
  // Each grid's one column on a narrower screen is minmax(0, 1fr): an auto column would grow to the
  // tables' width and the drawing's, and the page would scroll sideways rather than the tables
  return (
    <div className="flex flex-col gap-12 lg:gap-16">
      <StateSprite id={SPRITE} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-y-10 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-gutter lg:gap-y-8">
        {introduced ? intro : null}
        <div className="lg:col-span-7 lg:row-span-2 lg:row-start-1">
          <InspectionDiagram
            id={DIAGRAM}
            bodyType={car.bodyType}
            inspection={inspection}
            words={words}
            sprite={SPRITE}
            locale={locale}
            names={names}
            t={t}
          />
          <InspectionIsland island={islandOf(car, words, report, locale, t)} failure={null}>
            {null}
          </InspectionIsland>
        </div>
        <div
          className={cn(
            "flex flex-col gap-8 lg:col-span-5 lg:col-start-8",
            introduced ? "lg:row-start-2" : "lg:row-span-2 lg:row-start-1",
          )}
        >
          <StateKey inspection={inspection} locale={locale} t={t} />
          <MechanicalChips inspection={inspection} fuel={car.fuelType} t={t} />
          <ReportSource inspection={inspection} viewable={report !== null} t={t} />
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-y-12 xl:grid-cols-12 xl:gap-x-gutter">
        <PanelTable words={words} names={names} t={t} />
        <div className="flex flex-col gap-10 xl:col-span-5">
          <MechanicalTable inspection={inspection} fuel={car.fuelType} locale={locale} t={t} />
          <p className="inspection-advisory flex gap-2 type-small text-muted">
            <span>
              <InfoIcon aria-hidden="true" className="size-icon" />
            </span>
            {t("inspection.advisory")}
          </p>
        </div>
      </div>
    </div>
  );
}

/** FR-13.6: no inspection yet, and the question that asks the dealer for it, where there is one */
function NotPublished({ question, t }: { question: LabelledAction | null; t: Translate }) {
  return (
    <div className="flex max-w-measure flex-col items-start gap-5 border border-dashed border-line p-6">
      <p className="flex items-center gap-3 type-body text-muted">
        <ClipboardTextIcon aria-hidden="true" className="size-icon-lg shrink-0" />
        {t("inspection.notPublished")}
      </p>
      {question === null ? null : (
        // A long question wraps on a narrow phone rather than run out of the box
        <ContactControl
          action={question.action}
          className={cn(buttonClasses({ variant: "secondary" }), "h-auto min-h-11 py-2 text-start whitespace-normal")}
        >
          <WhatsappLogoIcon aria-hidden="true" className="size-icon shrink-0" />
          {question.label}
        </ContactControl>
      )}
    </div>
  );
}

type IntroProps = { inspection: PublicInspection; fuel: FuelType; t: Translate };

/** The report's opening: its label (BR-07), and BR-09's summary beside it with no prefix */
function Intro({ inspection, fuel, t }: IntroProps) {
  const label = inspectionLabel(inspection.filled);
  const summary = pageSummary(inspection, fuel, t, { prefix: false });
  return (
    <div className="flex flex-col items-start gap-4 lg:col-span-5 lg:col-start-8 lg:row-start-1">
      {label === null ? null : (
        <p className={cn(FILLED_CHIP, "inline-flex items-center gap-2 type-small")}>
          <ClipboardTextIcon aria-hidden="true" className="size-icon shrink-0" />
          {t(`card.${label}`)}
        </p>
      )}
      {summary === null ? null : <p className="type-lead">{summary}</p>}
    </div>
  );
}

/**
 * The official report's image as a photo the fullscreen viewer shows alone, or null for a PDF, a
 * report the page can't show, and an image whose size isn't known, which opens on its own
 */
function reportPhoto(report: PublicInspection["report"], title: string): GalleryPhoto | null {
  if (report === null || report === "unavailable" || report.format !== "image") return null;
  const { src, width, height } = report;
  if (width === null || height === null) return null;
  // Its group is never shown, as the report's words name every group the report (islandOf)
  return {
    id: "report",
    group: "exterior",
    alt: title,
    note: null,
    src,
    srcSet: `${src} ${width}w`,
    largest: src,
    width,
    height,
    color: null,
  };
}

/** What the island works with: the diagram, and the close-ups and the report its viewer shows */
function islandOf(
  car: PublicCarDTO,
  words: ReadonlyMap<PanelId, PanelWords>,
  report: GalleryPhoto | null,
  locale: AppLocale,
  t: Translate,
): InspectionEnhanceProps {
  const linked = LANDING_ORDER.flatMap((panel) => words.get(panel)?.closeup ?? []);
  // Two panels may show in one close-up
  const closeups = [...new Map(linked.map((photo) => [photo.id, photo])).values()];
  const title = t("inspection.title");
  return {
    diagram: DIAGRAM,
    dir: directionOf(locale),
    closeups: { photos: closeups, words: viewerWords(car, locale, t, [closeups.length]), failure: "PHOTO" },
    report:
      report === null
        ? null
        : {
            photos: [report],
            words: {
              ...viewerWords(car, locale, t, [1]),
              groups: { exterior: title, interior: title, engine: title, imperfection: title },
            },
            // A report whose file fails says so, as one the server knows is gone does (FR-13)
            failure: "REPORT",
            unavailable: t("inspection.reportUnavailable"),
          },
  };
}

/** The date the dealer declared the inspection, beside the section's heading, or nothing without one */
export function inspectionDeclared({ car, locale, t }: SectionProps): ReactNode {
  if (car.inspection === null) return null;
  return (
    <p className="type-small text-muted">
      {t("inspection.declared", { date: formatDate(car.inspection.declaredOn, locale) })}
    </p>
  );
}

type StateKeyProps = { inspection: PublicInspection; locale: AppLocale; t: Translate };

/**
 * The key of the panels' states, in ruled rows of each state's swatch, icon and name and how many
 * panels are in it, every state's row always and a state with none muted, at most 20 rem wide, so
 * each count stands near its name. Screen readers get the counts as inspection.counts writes them,
 * and the rows' figures are for the eye alone.
 */
function StateKey({ inspection, locale, t }: StateKeyProps) {
  const counts = panelCounts(inspection.panels);
  const figure = (state: PanelState) => formatNumber(counts[state], locale);
  return (
    <div className="max-w-80">
      <p className="sr-only">
        {t("inspection.counts", {
          original: figure("original"),
          touchUp: figure("touch_up"),
          repainted: figure("repainted"),
          replaced: figure("replaced"),
        })}
      </p>
      {counts.unknown > 0 ? (
        <p className="sr-only">{t("inspection.unknownCount", { count: figure("unknown") })}</p>
      ) : null}
      <ul aria-hidden="true" className="type-small">
        {PANEL_STATES.map((state) => (
          <li
            key={state}
            className={cn(
              "flex items-center gap-3 border-b border-line py-2 first:border-t",
              counts[state] === 0 && "text-muted",
            )}
          >
            <StateSwatch sprite={SPRITE} state={state} />
            <StateGlyph sprite={SPRITE} glyph={state} className={cn("size-icon shrink-0", PANEL_INK[state])} />
            <span className="grow">{t(`enum.panel_state.${state}`)}</span>
            <Figures>{figure(state)}</Figures>
          </li>
        ))}
      </ul>
    </div>
  );
}

type MechanicalProps = { inspection: PublicInspection; fuel: FuelType; t: Translate };

/** A mechanical state's word in its chip: Sound muted, a finding at 500, Not inspected as the name is */
const MECH_WORD: Readonly<Record<MechState, string | undefined>> = {
  sound: "text-muted",
  notes: "font-medium",
  issue: "font-medium",
  unknown: undefined,
};

/**
 * The mechanical items as chips, each its state's icon, its name and its state, a finding's chip
 * ringed in its state's colour as a panel's plate is (inspection.css)
 */
function MechanicalChips({ inspection, fuel, t }: MechanicalProps) {
  return (
    <ul aria-label={t("inspection.mechanical")} className="flex flex-wrap gap-2">
      {MECHANICAL_ITEMS.map((item) => {
        const { state } = inspection.mechanical[item];
        return (
          <li
            key={item}
            className={cn(FILLED_CHIP, "mech-chip inline-flex items-center gap-2 type-small")}
            data-state={state}
          >
            <StateGlyph sprite={SPRITE} glyph={state} className={cn("size-icon shrink-0", MECH_INK[state])} />
            {t(`inspection.item.${itemWord(item, fuel)}`)}
            {/* So it reads "Chassis: Sound" aloud and when copied */}
            <span className="sr-only">: </span>
            <span className={MECH_WORD[state]}>{t(`enum.mech_state.${state}`)}</span>
          </li>
        );
      })}
    </ul>
  );
}

type SourceProps = {
  inspection: PublicInspection;
  /** Whether the report is an image the fullscreen viewer can show */
  viewable: boolean;
  t: Translate;
};

/** Where the inspection was done, and its official report: a link, or a line where its file is gone */
function ReportSource({ inspection: { testCenterName, report }, viewable, t }: SourceProps) {
  if (testCenterName === null && report === null) return null;
  return (
    <div className="flex flex-col items-start gap-4">
      {testCenterName === null ? null : (
        <dl className="flex flex-col gap-1">
          <dt className="type-small text-muted">{t("inspection.testCentre")}</dt>
          <dd className="type-body">{isolateScripts(testCenterName)}</dd>
        </dl>
      )}
      <ReportLink report={report} viewable={viewable} t={t} />
    </div>
  );
}

/**
 * FR-13.4's link: an image the fullscreen viewer can show opens in it, which the island opens in
 * the tab's place (with no script, the image opens alone in it); a PDF, or an image whose size isn't
 * known, opens in a new tab, with the arrow that says so. A report whose file the page can't show
 * says so (FR-13's error state).
 */
function ReportLink({ report, viewable, t }: Omit<SourceProps, "inspection"> & { report: PublicInspection["report"] }) {
  if (report === null) return null;
  if (report === "unavailable") return <p className="type-small text-muted">{t("inspection.reportUnavailable")}</p>;
  return (
    <a
      href={report.src}
      target="_blank"
      rel="noreferrer"
      data-view-report={viewable ? "" : undefined}
      className={buttonClasses()}
    >
      {t("inspection.viewReport")}
      {viewable ? null : <ArrowUpRightIcon aria-hidden="true" className="size-icon rtl:-scale-x-100" />}
    </a>
  );
}

type PanelTableProps = { words: ReadonlyMap<PanelId, PanelWords>; names: UnitNames; t: Translate };

/**
 * FR-13.2's panel table, the diagram's equal in words: each panel in the landing order with its
 * state, its paint reading and band (BR-08), its note and, where any panel has one, its close-up.
 * Original paint and the factory band are muted, so what isn't stands out. Each panel's name is on
 * one line from 768 px, as its state always is, and from 1440 px the table fills the diagram's 7
 * columns (DESIGN §7.2.3).
 */
function PanelTable({ words, names, t }: PanelTableProps) {
  const panels = LANDING_ORDER.flatMap((panel) => words.get(panel) ?? []);
  const closeups = panels.some(({ closeup }) => closeup !== null);
  const head = [
    t("inspection.table.panel"),
    t("inspection.table.state"),
    t("inspection.table.microns"),
    t("inspection.table.note"),
    ...(closeups ? [t("inspection.table.photo")] : []),
  ];
  const rows = panels.map(({ panel, name, state, note, closeup }) => {
    const cells = [
      name,
      <span key="state" className="flex items-center gap-2">
        <StateSwatch sprite={SPRITE} state={panel.state} />
        <StateGlyph sprite={SPRITE} glyph={panel.state} className={cn("size-icon shrink-0", PANEL_INK[panel.state])} />
        <span className={cn("whitespace-nowrap", panel.state === "original" && "text-muted")}>{state}</span>
      </span>,
      <Reading key="reading" panel={panel} names={names} t={t} />,
      <Note key="note" note={note} />,
    ];
    const photo = closeup === null ? null : <CloseupLink key="closeup" closeup={closeup} size="table" />;
    return closeups ? [...cells, photo] : cells;
  });
  return (
    <div className="xl:col-span-7">
      <h3 className="type-lead font-medium">{t("inspection.panels")}</h3>
      <DataTable label={t("inspection.panels")} head={head} rows={rows} stretch fade />
    </div>
  );
}

type ReadingProps = { panel: PanelWords["panel"]; names: UnitNames; t: Translate };

/**
 * A panel's paint reading in figures, held to a width so the bands line up beside them, with its
 * band (BR-08), whole on one line beside the figures, or under them where the column is narrow
 */
function Reading({ panel: { microns, band }, names, t }: ReadingProps) {
  if (microns === null || band === null) return null;
  return (
    <span className="flex flex-wrap items-baseline gap-x-3">
      <Quantity value={microns} unit="micron" names={names} figures className="min-w-20" />
      <span className={cn("whitespace-nowrap", band === "factory" ? "text-muted" : "font-medium")}>
        {t(`inspection.band.${band}`)}
      </span>
    </span>
  );
}

type MechanicalTableProps = MechanicalProps & { locale: AppLocale };

/**
 * FR-13.2's mechanical table: the chassis, engine or motor, and gearbox, each its state and note.
 * Each item's name is on one line from 768 px, and from 1440 px the table fills the 5 columns
 * beside the panel table (DESIGN §7.2.3).
 */
function MechanicalTable({ inspection, fuel, locale, t }: MechanicalTableProps) {
  const rows = MECHANICAL_ITEMS.map((item) => {
    const { state, note } = inspection.mechanical[item];
    return [
      t(`inspection.item.${itemWord(item, fuel)}`),
      <span key="state" className="flex items-center gap-2">
        <StateGlyph sprite={SPRITE} glyph={state} className={cn("size-icon shrink-0", MECH_INK[state])} />
        <span className={cn(state === "sound" && "text-muted")}>{t(`enum.mech_state.${state}`)}</span>
      </span>,
      <Note key="note" note={textIn(note, locale)} />,
    ];
  });
  const head = [t("inspection.table.item"), t("inspection.table.state"), t("inspection.table.note")];
  return (
    <div>
      <h3 className="type-lead font-medium">{t("inspection.mechanical")}</h3>
      <DataTable label={t("inspection.mechanical")} head={head} rows={rows} narrow stretch fade />
    </div>
  );
}

/** A note in the language it's written in, the page's or the other (BR-28) */
function Note({ note }: { note: LocalizedText | null }) {
  if (note === null) return null;
  return (
    <span lang={note.lang} dir={directionOf(note.lang)}>
      {note.text}
    </span>
  );
}
