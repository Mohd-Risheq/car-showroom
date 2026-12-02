import { type ComponentType, useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { type Input, inputOfClick } from "@/components/ui/dialog-input";
import { onDemand } from "@/lib/on-demand";
import type { PhotoViewerProps } from "./photo-viewer";

// The car page's fullscreen viewer on demand (D-047), as the gallery and the inspection's island
// open it: its code loads when a finger or the focus lands on what opens it, or at the press that
// opens it, and offline it stays closed, the next press loading it again. It mounts closed, then
// opens, as a dialog that mounts open skips its entrance, and it shows at once when the keyboard
// opened it (DESIGN §4.2). A page Next.js keeps, hidden, after a navigation away closes its viewer,
// which would otherwise hold the focus and the page's scroll from the page that follows, and opens
// none whose code arrives after (Activity).

/** The viewer's code, which one load brings in for the gallery and the inspection both */
const loadViewer = onDemand(() => import("./photo-viewer").then(({ PhotoViewer }) => PhotoViewer), "CHUNK_VIEWER");

/** The viewer once its code is in, whether it is open and how, and the ways to load and to open it */
export function useViewerOnDemand() {
  const [Viewer, setViewer] = useState<ComponentType<PhotoViewerProps> | null>(null);
  const [open, setOpen] = useState(false);
  const [openedBy, setOpenedBy] = useState<Input>("pointer");
  /** Whether the page is on the screen, so a viewer whose code arrives after a navigation away opens nothing */
  const onScreen = useRef(false);

  useEffect(() => {
    onScreen.current = true;
    return () => {
      onScreen.current = false;
      setOpen(false);
    };
  }, []);

  /** Loads the viewer's code ahead of the press that opens it */
  const prepare = useCallback(() => loadViewer((component) => setViewer(() => component)), []);

  /** Opens the viewer for the click, once its code is in */
  const show = useCallback(
    (click: { readonly detail: number }) => {
      setOpenedBy(inputOfClick(click));
      if (Viewer !== null) {
        setOpen(true);
        return;
      }
      loadViewer((component) => {
        if (!onScreen.current) return;
        flushSync(() => setViewer(() => component));
        setOpen(true);
      });
    },
    [Viewer],
  );

  return { Viewer, open, setOpen, openedBy, prepare, show };
}
