import {
  CheckCircleIcon,
  InfoIcon,
  PaintBrushIcon,
  PaintRollerIcon,
  QuestionIcon,
  ShieldCheckIcon,
  SwapIcon,
  WarningOctagonIcon,
} from "@phosphor-icons/react/ssr";
import { customProperties } from "@/lib/custom-properties";
import type { MechState, PanelState } from "@/lib/db/enums";

// DESIGN §3.8's state icons and swatches, which the diagram's plates, the report's key, its chips
// and its tables draw many times over: a sprite holds each icon once, and the swatches' patterns,
// and each use draws it by reference, so the page carries every drawing once (inspection.css). A
// state's swatch is a small panel in the state's outline and pattern, as the diagram draws it.

/** Each state's Phosphor icon: a panel's, and a mechanical item's, whose unknown is a panel's */
const GLYPHS = {
  original: ShieldCheckIcon,
  touch_up: PaintBrushIcon,
  repainted: PaintRollerIcon,
  replaced: SwapIcon,
  unknown: QuestionIcon,
  sound: CheckCircleIcon,
  notes: InfoIcon,
  issue: WarningOctagonIcon,
} as const satisfies Record<PanelState | MechState, unknown>;

export type StateGlyphName = keyof typeof GLYPHS;

/** A panel state's colour, for its icon beside its words (§3.8): touch-up's icon at full --warn */
export const PANEL_INK = {
  original: "text-ink",
  touch_up: "text-warn",
  repainted: "text-warn",
  replaced: "text-fail",
  unknown: "text-meta",
} as const satisfies Record<PanelState, string>;

/** A mechanical item's state's colour, for its icon (§3.8) */
export const MECH_INK = {
  sound: "text-ink",
  notes: "text-warn",
  issue: "text-fail",
  unknown: "text-meta",
} as const satisfies Record<MechState, string>;

/** The swatches' patterns, in the swatch's own pixels: 8 px apart at 45°, as the diagram's are */
const SWATCH = { width: 28, height: 20, step: 8 } as const;

const glyphId = (sprite: string, glyph: StateGlyphName) => `${sprite}-glyph-${glyph}`;
const swatchId = (sprite: string, pattern: "dots" | "hatch" | "cross") => `${sprite}-swatch-${pattern}`;

/** The sprite, once on a page for each id: the states' icons and the swatches' patterns */
export function StateSprite({ id }: { id: string }) {
  const { step } = SWATCH;
  const patternProps = { patternUnits: "userSpaceOnUse", width: step, height: step, patternTransform: "rotate(-45)" };
  return (
    // Out of sight but laid out, as a pattern in an element that isn't drawn draws nothing
    <svg aria-hidden="true" className="diagram-sprite absolute size-0 overflow-hidden">
      {Object.entries(GLYPHS).map(([glyph, Icon]) => (
        <symbol key={glyph} id={glyphId(id, glyph as StateGlyphName)} viewBox="0 0 256 256">
          <Icon size={256} />
        </symbol>
      ))}
      <pattern id={swatchId(id, "dots")} {...patternProps}>
        <circle className="diagram-paint-touch" cx={step / 2} cy={step / 2} r={1.3} />
      </pattern>
      <pattern id={swatchId(id, "hatch")} {...patternProps}>
        <rect className="diagram-paint-warn" width={1.5} height={step} />
      </pattern>
      <pattern id={swatchId(id, "cross")} {...patternProps}>
        <rect className="diagram-paint-fail" width={1.3} height={step} />
        <rect className="diagram-paint-fail" width={step} height={1.3} />
      </pattern>
    </svg>
  );
}

type StateGlyphProps = {
  sprite: string;
  glyph: StateGlyphName;
  /** Its classes, an icon's size by default; a plate sizes its glyph itself (inspection.css) */
  className?: string;
};

/** A state's icon, drawn from the sprite, beside the words that name the state */
export function StateGlyph({ sprite, glyph, className = "size-icon shrink-0" }: StateGlyphProps) {
  return (
    <svg aria-hidden="true" className={className}>
      <use href={`#${glyphId(sprite, glyph)}`} />
    </svg>
  );
}

/** A panel state's swatch, drawn from the sprite's patterns */
export function StateSwatch({ sprite, state }: { sprite: string; state: PanelState }) {
  const { width, height } = SWATCH;
  const fills = customProperties({
    "--swatch-dots": `url(#${swatchId(sprite, "dots")})`,
    "--swatch-hatch": `url(#${swatchId(sprite, "hatch")})`,
    "--swatch-cross": `url(#${swatchId(sprite, "cross")})`,
  });
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width} ${height}`}
      className="diagram-swatch"
      data-state={state}
      style={fills}
    >
      <rect x={0.5} y={0.5} width={width - 1} height={height - 1} />
    </svg>
  );
}
