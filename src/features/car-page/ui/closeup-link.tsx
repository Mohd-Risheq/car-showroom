import { cn } from "@/lib/class-names";
import type { GalleryPhoto } from "./photo-gallery";
import { CarPhoto } from "./photo-parts";

// A panel's close-up, as the inspection's panel table and the panel's popover show it (FR-13.8): a
// link to the photo's largest file, which the inspection's island opens in the fullscreen viewer
// instead, by the photo the link names (inspection-enhance.tsx). It keeps its width beside the
// popover's note, however long. Rendered on the server alone.

/** A close-up's width where it shows, and the width the browser picks its file for */
const CLOSEUP_SIZES = {
  table: { width: "w-20", sizes: "5rem" },
  popover: { width: "w-28", sizes: "7rem" },
} as const;

type CloseupLinkProps = { closeup: GalleryPhoto; size: keyof typeof CLOSEUP_SIZES };

export function CloseupLink({ closeup, size }: CloseupLinkProps) {
  const { width, sizes } = CLOSEUP_SIZES[size];
  return (
    <a
      href={closeup.largest}
      target="_blank"
      rel="noreferrer"
      data-view-photo={closeup.id}
      className={cn("pressable block aspect-card shrink-0 cursor-zoom-in bg-surface-2", width)}
    >
      <CarPhoto photo={closeup} broken={false} sizes={sizes} loading="lazy" className="size-full object-cover" />
    </a>
  );
}
