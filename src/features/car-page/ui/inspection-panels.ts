import { panelStateKey } from "@/features/inspection/domain/panel-words";
import type { PanelId } from "@/lib/db/enums";
import type { PublicInspection, PublicPanel } from "@/lib/db/public-dto";
import { formatAmount } from "@/lib/format/units";
import { type LocalizedText, textIn } from "@/lib/i18n/bilingual";
import type { AppLocale } from "@/lib/i18n/locales";
import type { GalleryPhoto } from "./photo-gallery";
import type { Translate } from "./translate";

// The words each panel of a car's inspection takes on its page, written once for the diagram's
// buttons and popovers and the panel table (FR-13): its name, its state's words, its button's name
// (inspection.panelLabel, DESIGN §5.2), its note in the page's language or the other one (BR-28),
// and its close-up, where the gallery shows that photo (FR-13.8).

export type PanelWords = {
  readonly panel: PublicPanel;
  readonly name: string;
  /** Its state, or Not declared where it has a reading and no state (FR-13) */
  readonly state: string;
  /** Its button's name: "Hood: Repainted, 240 microns" */
  readonly label: string;
  readonly note: LocalizedText | null;
  readonly closeup: GalleryPhoto | null;
};

/** Each panel's words, by its id */
export function panelWords(
  inspection: PublicInspection,
  photos: readonly GalleryPhoto[],
  locale: AppLocale,
  t: Translate,
): ReadonlyMap<PanelId, PanelWords> {
  const byId = new Map(photos.map((photo) => [photo.id, photo]));
  return new Map(
    inspection.panels.map((panel) => {
      const name = t(`enum.panel_id.${panel.panelId}`);
      const state = t(panelStateKey(panel));
      const label = t("inspection.panelLabel", {
        panel: name,
        state,
        hasMicrons: panel.microns === null ? "no" : "yes",
        microns: panel.microns === null ? "" : formatAmount(panel.microns, "micron", locale),
      });
      const closeup = panel.closeupPhotoId === null ? null : (byId.get(panel.closeupPhotoId) ?? null);
      return [panel.panelId, { panel, name, state, label, note: textIn(panel.note, locale), closeup }];
    }),
  );
}
