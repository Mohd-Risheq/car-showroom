import type { Question } from "@/features/contact/domain/questions";
import type { ItemWord, SummaryKey } from "@/features/inspection/domain/summary";
import type { MechState, PanelId, PanelState, PhotoGroup, SohSource } from "@/lib/db/enums";
import type { FEATURE_GROUPS } from "@/lib/db/feature-keys";
import type { MicronBand, MileageBand } from "@/lib/db/public-dto";
import type { FactCopy, FactLabel } from "../domain/facts";

// The car page's copy (DESIGN §9.2's car deck, the fields and values its facts name, and the errors
// the page and its sections show), which its parts take from the page, so each renders with no
// request of its own

export type CarPageKey =
  | `car.${"ref" | "priceReduced" | "priceBeforeCustoms" | "reserved" | "sold" | "findSimilar"}`
  | `car.${"share" | "linkCopied"}`
  | "card.priceDropped"
  | "car.facts.title"
  | FactLabel
  | FactCopy
  | `car.mileage.${MileageBand | "info"}`
  | `car.${"battery" | "batterySource" | "warranty"}`
  | `enum.soh_source.${SohSource}`
  | `car.features.${"title" | keyof typeof FEATURE_GROUPS}`
  | `car.description.${"title" | "onlyArabic" | "onlyEnglish"}`
  | `car.gallery.${"alt" | "altImperfection" | "imperfection" | "more" | "fullscreen" | "position" | "zoomIn" | "zoomOut"}`
  | `enum.photo_group.${PhotoGroup}`
  | "car.sectionError"
  | `evidence.${"title" | "closeups" | "inspection" | "none" | "item.inspection"}`
  | `inspection.${"title" | "diagram" | "declared" | "testCentre" | "advisory" | "viewReport"}`
  | `inspection.${"reportUnavailable" | "notPublished" | "counts" | "unknownCount" | "notDeclared"}`
  | `inspection.${"panelLabel" | "panels" | "mechanical" | "diagramUnit"}`
  | `inspection.table.${"panel" | "state" | "microns" | "note" | "photo" | "item"}`
  | `inspection.side.${"left" | "right"}`
  | `inspection.band.${MicronBand}`
  | `inspection.item.${ItemWord}`
  | SummaryKey
  | `card.${"inspected" | "partial"}`
  | "home.seeInspection"
  | `enum.panel_id.${PanelId}`
  | `enum.panel_state.${PanelState}`
  | `enum.mech_state.${MechState}`
  | `common.${"close" | "previous" | "next" | "copy" | "copied"}`
  | "errors.code.internal"
  | `contact.${"whatsapp.template" | "whatsapp.question" | "waitlist.template" | "viewing.template"}`
  | `contact.q.${Question}`
  | `contact.${"cta" | "more" | "call" | "qr" | "viewing.label"}`
  | `viewing.${"day" | "time" | "send" | "none"}`
  | `demo.${"previewTitle" | "contactPreview" | "copyMessage"}`
  | `visit.${"title" | "today" | "tomorrow" | "openNow" | "closedOpens" | "closedDay"}`
  | "format.range"
  | "car.stickyCta";

/** The catalog's messages, as next-intl's getTranslations() gives them */
export type Translate = (key: CarPageKey, values?: Record<string, string | number>) => string;
