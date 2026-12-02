import { XIcon } from "@phosphor-icons/react/ssr";
import { buttonClasses } from "@/components/ui/button-classes";
import { FILLED_CHIP } from "@/components/ui/chip-classes";
import { Figures } from "@/components/ui/figures";
import { Quantity } from "@/components/ui/quantity";
import { rulerAt, rulerEnd } from "@/features/inspection/domain/panel-words";
import { PANEL_INK, StateGlyph } from "@/features/inspection/ui/state-icons";
import { cn } from "@/lib/class-names";
import { customProperties } from "@/lib/custom-properties";
import type { MicronBand } from "@/lib/db/public-dto";
import { formatAmount, type UnitNames } from "@/lib/format/units";
import { type AppLocale, directionOf } from "@/lib/i18n/locales";
import type { MicronBands } from "@/lib/validation/settings";
import { CloseupLink } from "./closeup-link";
import type { PanelWords } from "./inspection-panels";
import type { Translate } from "./translate";

// FR-13.8's popover of a panel on the diagram (DESIGN §5.2): the panel's name and its state's chip
// on one row, the paint reading in figures with its band (BR-08) over a ruler of the dealer's
// bands, then the note with the close-up at its end, so the popover stays short enough to show
// whole under or over its panel's pin, its icon and reading. A native popover, which its panel's
// button opens and Escape or a press outside closes with no script, and a dialog that doesn't trap
// the focus: Tab goes into it from its panel and on out of it. The ruler runs from the inline
// start, so from the right in Arabic, and repeats the reading for the eye alone. The close-up links
// to its largest file, which the island opens in the fullscreen viewer instead
// (inspection-island.tsx).

type InspectionPopoverProps = {
  /** The popover's id, which its panel's button names */
  id: string;
  /** The anchor its panel's pin names, which the popover hangs from (inspection.css) */
  anchor: string;
  words: PanelWords;
  bands: MicronBands;
  /** The page's sprite of state icons */
  sprite: string;
  locale: AppLocale;
  names: UnitNames;
  t: Translate;
};

/** The ruler's shaded stretch for each band */
const stretchOf = (band: MicronBand, bands: MicronBands): readonly [number, number] => {
  if (band === "factory") return [0, bands.factoryMax];
  return band === "refinish" ? [bands.factoryMax, bands.refinishMax] : [bands.refinishMax, rulerEnd(bands)];
};

/** A place on the ruler, as a share of its length */
const placed = (microns: number, bands: MicronBands) => `${rulerAt(microns, bands) * 100}%`;

export function InspectionPopover({ id, anchor, words, bands, sprite, locale, names, t }: InspectionPopoverProps) {
  const { panel, name, state, note, closeup } = words;
  const title = `${id}-title`;
  return (
    // The popover sets no display of its own, which would show it closed
    <div
      id={id}
      popover="auto"
      role="dialog"
      aria-labelledby={title}
      className="panel-popover"
      style={customProperties({ "--anchor": anchor })}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <div className="flex grow flex-wrap items-center gap-x-3 gap-y-2">
            <h3 id={title} className="type-body font-medium">
              {name}
            </h3>
            <p className={cn(FILLED_CHIP, "inline-flex items-center gap-2 type-small")}>
              <StateGlyph
                sprite={sprite}
                glyph={panel.state}
                className={cn("size-icon shrink-0", PANEL_INK[panel.state])}
              />
              {state}
            </p>
          </div>
          {/* Its glyph on the title's row, its 44 px reaching past the row into the popover's padding */}
          <button
            type="button"
            popoverTarget={id}
            popoverTargetAction="hide"
            aria-label={t("common.close")}
            className={cn(buttonClasses({ variant: "quiet", size: "icon" }), "-my-2 -me-3 shrink-0")}
          >
            <XIcon aria-hidden="true" className="size-icon" />
          </button>
        </div>
        {panel.microns === null || panel.band === null ? null : (
          <div className="flex flex-col gap-1">
            <p className="type-small text-muted">{t("inspection.table.microns")}</p>
            <p className="flex flex-wrap items-baseline gap-x-3">
              <Quantity
                value={panel.microns}
                unit="micron"
                names={names}
                figures
                className="type-lead"
                unitClassName="type-small text-muted"
              />
              <span className={cn("type-small", panel.band === "factory" ? "text-muted" : "font-medium")}>
                {t(`inspection.band.${panel.band}`)}
              </span>
            </p>
            <MicronRuler microns={panel.microns} band={panel.band} bands={bands} locale={locale} />
          </div>
        )}
        {note === null && closeup === null ? null : (
          <div className="flex items-start gap-4">
            {note === null ? null : (
              <div className="flex min-w-0 grow flex-col gap-1">
                <p className="type-small text-muted">{t("inspection.table.note")}</p>
                <p lang={note.lang} dir={directionOf(note.lang)}>
                  {note.text}
                </p>
              </div>
            )}
            {closeup === null ? null : <CloseupLink closeup={closeup} size="popover" />}
          </div>
        )}
      </div>
    </div>
  );
}

type MicronRulerProps = { microns: number; band: MicronBand; bands: MicronBands; locale: AppLocale };

/**
 * The reading on a ruler of the dealer's bands, for the eye: the rule, its band's stretch shaded in
 * --line, 3:1 on the popover's surface, a tick where each band ends, a mark at the reading, and each
 * tick's figure below the mark's reach, so a reading by a band's end covers none. The stretch and
 * the mark keep an edge under forced colours, which drop their fills (DESIGN §4.5, §8.8).
 */
function MicronRuler({ microns, band, bands, locale }: MicronRulerProps) {
  const [from, to] = stretchOf(band, bands);
  return (
    <div aria-hidden="true" className="relative mt-2 h-12.5">
      <span
        className="absolute top-2 h-2 bg-line surface-edge"
        style={{
          insetInlineStart: placed(from, bands),
          width: `${(rulerAt(to, bands) - rulerAt(from, bands)) * 100}%`,
        }}
      />
      <span className="absolute inset-x-0 top-3 border-t border-line" />
      {[bands.factoryMax, bands.refinishMax].map((edge) => (
        <span
          key={edge}
          className="absolute top-2 h-2 border-s border-line"
          style={{ insetInlineStart: placed(edge, bands) }}
        >
          <span className="absolute top-5 -translate-x-1/2 type-small whitespace-nowrap text-meta rtl:translate-x-1/2">
            <Figures>{formatAmount(edge, "micron", locale)}</Figures>
          </span>
        </span>
      ))}
      <span
        className="absolute top-0 h-6 w-0.5 -translate-x-1/2 bg-ink surface-edge rtl:translate-x-1/2"
        style={{ insetInlineStart: placed(microns, bands) }}
      />
    </div>
  );
}
