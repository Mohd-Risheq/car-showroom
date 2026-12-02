import type { ReactNode } from "react";
import { Figures } from "@/components/ui/figures";
import { customProperties } from "@/lib/custom-properties";
import { PANEL_IDS, type PanelId, type PanelState } from "@/lib/db/enums";
import type { MicronBand } from "@/lib/db/public-dto";
import type { BodyDrawing, Box, DrawingDetail } from "../domain/drawings/drawing";
import { StateGlyph } from "./state-icons";

// DESIGN §3.7's drawing of a car's 13 panels in their states (§3.8), which the car page's report
// draws, and the scan (T-39), the editor (T-50) and the window card (T-55) will: SVG hidden from
// assistive technology, as what draws it says in words what it shows (DESIGN §8.6). The drawing has
// the car's front at the left and its left side at the bottom; in Arabic one group turns it 180°,
// never a mirror, so the front is at the inline start in both languages and each side's panels stay
// on that side's edge (FR-13.10a). Glass, lights, wheels and trim lie under the panels, each panel
// a separate path with data-panel-id (§3.7), outlined and patterned by its state, its outline
// clipped to the panel, and a seam in the page's ground over the shut lines. The icons stand
// upright on plates in an HTML layer over it, each at its panel's icon point, which in Arabic is
// where the turn takes it, and on a wide drawing a plate carries its panel's reading in figures,
// whose unit the page names once. A plate and its reading make the panel's pin, which names an
// anchor, as the car page's popovers hang from the pins. What sits over the drawing, as the car
// page's panel buttons, comes in as children, and finds the panels' outlines by outlineHref. Every
// id and anchor name starts with the drawing's id, so a page can draw more than one. inspection.css
// styles it all.

/**
 * The patterns' tiers, which the drawing's width on the screen picks (inspection.css): how far apart
 * a pattern's marks are and how big, in units of a drawing 1000 wide, so they stay between 6.4 and
 * 9.3 px apart and their lines about 1.2 to 1.6 px wide at any width (D-051)
 */
const TIERS = [
  { repeat: 23, hatch: 4.1, cross: 3.6, dot: 3.9 },
  { repeat: 16.5, hatch: 2.9, cross: 2.6, dot: 2.8 },
  { repeat: 11.5, hatch: 2.05, cross: 1.8, dot: 1.95 },
] as const;

/** The details under the panels: glass and lights in a fine line, wheels and trim */
const UNDER = new Set<DrawingDetail["kind"]>(["glass", "light", "wheel", "trim"]);
/** The details whose line is drawn inside them, clipped as a panel's outline is */
const LINED = new Set<DrawingDetail["kind"]>(["glass", "light"]);

const shapeId = (id: string, panel: PanelId) => `${id}-shape-${panel}`;
const clipId = (id: string, part: string) => `${id}-clip-${part}`;
const detailId = (id: string, detail: DrawingDetail) => `${id}-detail-${detail.id}`;
const patternId = (id: string, pattern: "dots" | "hatch" | "cross", tier: number) => `${id}-${pattern}-${tier}`;

/** The reference to a panel's outline, one closed path: its button's shape and its ring's line */
export const outlineHref = (id: string, panel: PanelId) => `#${id}-outline-${panel}`;

/** The anchor a panel's pin names, its plate and reading, which its popover hangs from */
export const pinAnchor = (id: string, panel: PanelId) => `--${id}-${panel}`;

/** A fraction written short, for a place on the drawing */
const fraction = (value: number) => String(Math.round(value * 10_000) / 10_000);

/** A panel's paint reading as its plate carries it: its figures, in its band's colour (BR-08) */
export type PlateReading = { figures: string; band: MicronBand };

/**
 * A box on the drawing as it shows in the direction: turned 180° in Arabic, about the drawing's
 * centre, so it keeps its size and moves to the opposite corner
 */
export function shownBox([x, y, width, height]: Box, drawing: BodyDrawing, dir: "rtl" | "ltr"): Box {
  return dir === "rtl"
    ? [drawing.width - x - width, drawing.height - y - height, width, height]
    : [x, y, width, height];
}

/** A box's place and size as fractions of the drawing's, for a layer over it to place by */
export function placeOf(box: Box, drawing: BodyDrawing) {
  const [x, y, width, height] = box;
  return {
    "--x": fraction(x / drawing.width),
    "--y": fraction(y / drawing.height),
    "--w": fraction(width / drawing.width),
    "--h": fraction(height / drawing.height),
  } as const;
}

type DiagramDrawingProps = {
  /** Unique on the page: the drawing's ids start with it */
  id: string;
  drawing: BodyDrawing;
  states: Readonly<Record<PanelId, PanelState>>;
  dir: "rtl" | "ltr";
  /** The id of the page's sprite of state icons (state-icons.tsx) */
  sprite: string;
  /** What a panel's plate carries under it on a drawing from 560 px: its paint reading */
  readings?: Readonly<Partial<Record<PanelId, PlateReading>>>;
  /** What lies over the drawing, as the car page's panel buttons */
  children?: ReactNode;
};

export function DiagramDrawing({ id, drawing, states, dir, sprite, readings = {}, children }: DiagramDrawingProps) {
  const { width, height, panels, details } = drawing;
  const scale = width / 1000;
  const fills = customProperties(
    Object.fromEntries(
      TIERS.flatMap((_, index) =>
        (["dots", "hatch", "cross"] as const).map((pattern) => [
          `--diagram-${pattern}-${index + 1}`,
          `url(#${patternId(id, pattern, index + 1)})`,
        ]),
      ),
    ),
  );
  const shape = (panel: PanelId) => `${panels[panel].outline} ${panels[panel].more ?? ""}`.trim();
  return (
    <div className="diagram-drawing">
      <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="diagram-svg" style={fills}>
        <defs>
          {PANEL_IDS.map((panel) => (
            <path
              key={panel}
              id={shapeId(id, panel)}
              d={shape(panel)}
              clipRule="evenodd"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {PANEL_IDS.map((panel) => (
            <path
              key={panel}
              id={outlineHref(id, panel).slice(1)}
              d={panels[panel].outline}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {PANEL_IDS.map((panel) => (
            <clipPath key={panel} id={clipId(id, panel)}>
              <use href={`#${shapeId(id, panel)}`} />
            </clipPath>
          ))}
          {details.map((detail) => (
            <path key={detail.id} id={detailId(id, detail)} d={detail.d} vectorEffect="non-scaling-stroke" />
          ))}
          {details
            .filter(({ kind }) => LINED.has(kind))
            .map((detail) => (
              <clipPath key={detail.id} id={clipId(id, detail.id)}>
                <use href={`#${detailId(id, detail)}`} />
              </clipPath>
            ))}
          {TIERS.map(({ repeat, hatch, cross, dot }, index) => {
            const step = repeat * scale;
            const tier = index + 1;
            const pattern = {
              patternUnits: "userSpaceOnUse",
              width: step,
              height: step,
              patternTransform: "rotate(-45)",
            };
            return [
              <pattern key={`dots-${tier}`} id={patternId(id, "dots", tier)} {...pattern}>
                <circle className="diagram-paint-touch" cx={step / 2} cy={step / 2} r={dot * scale} />
              </pattern>,
              <pattern key={`hatch-${tier}`} id={patternId(id, "hatch", tier)} {...pattern}>
                <rect className="diagram-paint-warn" width={hatch * scale} height={step} />
              </pattern>,
              <pattern key={`cross-${tier}`} id={patternId(id, "cross", tier)} {...pattern}>
                <rect className="diagram-paint-fail" width={cross * scale} height={step} />
                <rect className="diagram-paint-fail" width={step} height={cross * scale} />
              </pattern>,
            ];
          })}
        </defs>
        <g transform={dir === "rtl" ? `rotate(180 ${width / 2} ${height / 2})` : undefined}>
          {details
            .filter(({ kind }) => UNDER.has(kind))
            .map((detail) => (
              <use
                key={detail.id}
                href={`#${detailId(id, detail)}`}
                className="diagram-detail"
                data-kind={detail.kind}
                clipPath={LINED.has(detail.kind) ? `url(#${clipId(id, detail.id)})` : undefined}
              />
            ))}
          {PANEL_IDS.map((panel) => (
            <path
              key={panel}
              data-panel-id={panel}
              data-state={states[panel]}
              d={shape(panel)}
              className="diagram-state"
              clipPath={`url(#${clipId(id, panel)})`}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {details
            .filter(({ kind }) => !UNDER.has(kind))
            .map((detail) => (
              <use
                key={detail.id}
                href={`#${detailId(id, detail)}`}
                className="diagram-detail"
                data-kind={detail.kind}
              />
            ))}
          <g className="diagram-seams">
            {PANEL_IDS.map((panel) => (
              <use key={panel} href={`#${shapeId(id, panel)}`} />
            ))}
            {details
              .filter(({ kind }) => LINED.has(kind))
              .map((detail) => (
                <use key={detail.id} href={`#${detailId(id, detail)}`} />
              ))}
          </g>
        </g>
      </svg>
      <div aria-hidden="true" className="diagram-plates">
        {PANEL_IDS.map((panel) => {
          const [x, y] = panels[panel].icon;
          const [left, top] = shownBox([x, y, 0, 0], drawing, dir);
          const reading = readings[panel];
          return (
            <span
              key={panel}
              className="diagram-pin"
              data-panel={panel}
              style={customProperties({
                "--x": fraction(left / width),
                "--y": fraction(top / height),
                "--anchor": pinAnchor(id, panel),
              })}
            >
              <span className="diagram-plate" data-state={states[panel]}>
                <StateGlyph sprite={sprite} glyph={states[panel]} className="block" />
              </span>
              {reading === undefined ? null : (
                <span className="diagram-reading type-small" data-band={reading.band}>
                  <Figures>{reading.figures}</Figures>
                </span>
              )}
            </span>
          );
        })}
      </div>
      {children}
    </div>
  );
}
