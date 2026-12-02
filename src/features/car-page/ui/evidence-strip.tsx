import { ClipboardTextIcon, MagnifyingGlassPlusIcon } from "@phosphor-icons/react/ssr";
import { MISSING_CHIP, OUTLINE_CHIP } from "@/components/ui/chip-classes";
import { cn } from "@/lib/class-names";
import { formatNumber } from "@/lib/format/numbers";
import { isolate } from "@/lib/i18n/bidi";
import type { AppLocale } from "@/lib/i18n/locales";
import { closeupCount, type EvidenceSource } from "../domain/evidence";
import { IMPERFECTIONS_ID } from "../domain/gallery";
import { INSPECTION_ID } from "./sections";
import type { Translate } from "./translate";

// FR-09.13's evidence strip under the facts (DESIGN §7.2.3): a list labelled evidence.title of
// outline chips, as the gallery's group chips are, each a Phosphor icon and the evidence the car
// has, which links to where it shows. The chips wrap rather than scroll, and so do a chip's words on
// the narrowest screens, each chip 44 px tall at least. The inspection's chip leads, with how many
// of its 16 items the dealer stated (BR-07), and links to its section; a car without an inspection
// shows evidence.none in its place, plain text in a missing chip, so what isn't documented is as
// plain as what is (FR-09.13b). The close-ups' chip opens the gallery at its imperfection group
// (FR-09.13a), which the gallery follows from its fragment (photo-gallery.tsx), and a car without a
// close-up has none (FR-09.13c, D-046). Each later section's task adds its chip, or its
// evidence.none (D-049). The server renders it, with no script.

/** A chip whose words wrap where its line is too short for them */
const WRAPS = "h-auto min-h-11 py-2 whitespace-normal";

type EvidenceStripProps = { car: EvidenceSource; locale: AppLocale; t: Translate };

export function EvidenceStrip({ car, locale, t }: EvidenceStripProps) {
  const closeups = closeupCount(car);
  return (
    <ul aria-label={t("evidence.title")} className="flex flex-wrap gap-2">
      {car.inspection === null ? (
        <li className={cn(MISSING_CHIP, WRAPS)}>
          <ClipboardTextIcon aria-hidden="true" className="size-icon shrink-0" />
          {t("evidence.none", { item: t("evidence.item.inspection") })}
        </li>
      ) : (
        <li>
          <a href={`#${INSPECTION_ID}`} className={cn(OUTLINE_CHIP, WRAPS)}>
            <ClipboardTextIcon aria-hidden="true" className="size-icon shrink-0" />
            {t("evidence.inspection", { done: isolate(formatNumber(car.inspection.filled, locale)) })}
          </a>
        </li>
      )}
      {closeups > 0 && (
        <li>
          <a href={`#${IMPERFECTIONS_ID}`} className={cn(OUTLINE_CHIP, WRAPS)}>
            <MagnifyingGlassPlusIcon aria-hidden="true" className="size-icon shrink-0" />
            {t("evidence.closeups", { count: closeups })}
          </a>
        </li>
      )}
    </ul>
  );
}
