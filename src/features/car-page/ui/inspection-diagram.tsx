import { Fragment } from "react";
import { drawingFor } from "@/features/inspection/domain/drawings";
import { LANDING_ORDER } from "@/features/inspection/domain/landing";
import {
  DiagramDrawing,
  outlineHref,
  type PlateReading,
  placeOf,
  pinAnchor,
  shownBox,
} from "@/features/inspection/ui/diagram-drawing";
import { customProperties } from "@/lib/custom-properties";
import type { BodyType, PanelId, PanelState } from "@/lib/db/enums";
import type { PublicInspection } from "@/lib/db/public-dto";
import { formatAmount, type UnitNames } from "@/lib/format/units";
import { type AppLocale, directionOf } from "@/lib/i18n/locales";
import type { PanelWords } from "./inspection-panels";
import { InspectionPopover } from "./inspection-popover";
import type { Translate } from "./translate";

// FR-13's diagram on the car page (DESIGN §5.2, §7.2.3): the car's drawing (diagram-drawing.tsx)
// between its side labels, each over the edge where that side's panels are (FR-13.10b), and its 13
// panels as buttons in a group named inspection.diagram (DESIGN §8.6), in the landing order, front
// to rear (FR-14.6). Each button covers its panel's outline, clipped to it, so a press anywhere on
// the panel opens it, the window of a door too, and its name says the panel, its state and its
// reading (inspection.panelLabel). It opens its panel's popover, which hangs from the panel's icon
// and reading, with no script; each is a tab stop until the island makes the group one
// (inspection-island.tsx). From 560 px the plates carry each panel's reading in figures, muted in
// the factory band, and the upper side label's line ends with their unit, for the eye alone, as the
// buttons' names say each reading. The server renders it all.

type InspectionDiagramProps = {
  /** Unique on the page: the diagram's ids and anchor names start with it */
  id: string;
  bodyType: BodyType;
  inspection: PublicInspection;
  words: ReadonlyMap<PanelId, PanelWords>;
  /** The page's sprite of state icons */
  sprite: string;
  locale: AppLocale;
  names: UnitNames;
  t: Translate;
};

/** A popover's id, which its panel's button names, and the island finds the button by */
export const popoverId = (diagram: string, panel: PanelId) => `${diagram}-popover-${panel}`;

export function InspectionDiagram({
  id,
  bodyType,
  inspection,
  words,
  sprite,
  locale,
  names,
  t,
}: InspectionDiagramProps) {
  const dir = directionOf(locale);
  const drawing = drawingFor(bodyType);
  const states = Object.fromEntries(inspection.panels.map(({ panelId, state }) => [panelId, state])) as Record<
    PanelId,
    PanelState
  >;
  const readings: Partial<Record<PanelId, PlateReading>> = Object.fromEntries(
    inspection.panels.flatMap(({ panelId, microns, band }) =>
      microns === null || band === null ? [] : [[panelId, { figures: formatAmount(microns, "micron", locale), band }]],
    ),
  );
  // Arabic turns the drawing, which puts the left side's panels along its top edge
  const [top, bottom] = dir === "rtl" ? (["left", "right"] as const) : (["right", "left"] as const);
  return (
    <div id={id} className="diagram" style={customProperties({ "--dock": `--${id}-dock` })}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 pb-2 type-small text-muted">
        <p>{t(`inspection.side.${top}`)}</p>
        {Object.keys(readings).length === 0 ? null : (
          <p aria-hidden="true" className="diagram-unit">
            {t("inspection.diagramUnit")}
          </p>
        )}
      </div>
      <DiagramDrawing id={id} drawing={drawing} states={states} dir={dir} sprite={sprite} readings={readings}>
        {/* Each button's shape: its panel's outline, in the button's own box, turned with the drawing */}
        <svg aria-hidden="true" className="absolute size-0 overflow-hidden">
          {LANDING_ORDER.map((panel) => {
            const [x, y, width, height] = drawing.panels[panel].box;
            const fit =
              dir === "rtl"
                ? `matrix(${-1 / width} 0 0 ${-1 / height} ${(x + width) / width} ${(y + height) / height})`
                : `matrix(${1 / width} 0 0 ${1 / height} ${-x / width} ${-y / height})`;
            return (
              <clipPath key={panel} id={`${id}-hit-${panel}`} clipPathUnits="objectBoundingBox">
                <use href={outlineHref(id, panel)} transform={fit} />
              </clipPath>
            );
          })}
        </svg>
        <div role="group" aria-label={t("inspection.diagram")} className="diagram-panels">
          {LANDING_ORDER.map((panel) => {
            const panelWords = words.get(panel);
            if (panelWords === undefined) return null;
            const box = drawing.panels[panel].box;
            const [x, y, width, height] = box;
            const popover = popoverId(id, panel);
            const anchor = pinAnchor(id, panel);
            return (
              <Fragment key={panel}>
                <button
                  type="button"
                  popoverTarget={popover}
                  aria-haspopup="dialog"
                  aria-label={panelWords.label}
                  data-panel={panel}
                  data-state={panelWords.panel.state}
                  className="diagram-panel"
                  style={customProperties({
                    ...placeOf(shownBox(box, drawing, dir), drawing),
                    "--hit": `url(#${id}-hit-${panel})`,
                  })}
                >
                  <svg aria-hidden="true" viewBox={box.join(" ")} preserveAspectRatio="none" className="diagram-ring">
                    <use
                      href={outlineHref(id, panel)}
                      transform={dir === "rtl" ? `rotate(180 ${x + width / 2} ${y + height / 2})` : undefined}
                    />
                  </svg>
                </button>
                <InspectionPopover
                  id={popover}
                  anchor={anchor}
                  words={panelWords}
                  bands={inspection.bands}
                  sprite={sprite}
                  locale={locale}
                  names={names}
                  t={t}
                />
              </Fragment>
            );
          })}
        </div>
      </DiagramDrawing>
      <p className="pt-2 type-small text-muted">{t(`inspection.side.${bottom}`)}</p>
    </div>
  );
}
