"use client";

import { useEffect, useRef, useState } from "react";
import type { Input } from "@/components/ui/dialog-input";
import { panelKey } from "@/features/inspection/domain/landing";
import type { ClientErrorCode } from "@/lib/analytics/client-errors";
import { reportClientError } from "@/lib/analytics/track";
import { followsOnPage } from "../domain/gallery";
import type { GalleryPhoto, ViewerWords } from "./photo-gallery";
import { useViewerOnDemand } from "./viewer-on-demand";

// The inspection island's code (inspection-island.tsx), which works on the diagram the server
// rendered (inspection-diagram.tsx) rather than rendering it again. Its panels become one tab stop,
// the panel last in focus or open, and the arrow toward the car's rear moves on through them in the
// landing order, the other back, and Home and End to the ends (DESIGN §8.2). An open popover follows
// the focus, so it never hides the panel in focus (WCAG 2.4.11), and the focus leaving the diagram
// closes it. A popover opened from the keyboard, or in the place of another, shows at once, and one
// a press closes fades (DESIGN §4.2, §5.2). inspection.css says where it places a popover. Hung
// from its panel's pin, a caret points from it to the pin and follows the pin as a scroll or the
// window's new size takes the popover over it, where the screen leaves no room under it, or back
// under it. Docked under a narrow drawing, the island makes room for it there, so it covers
// nothing below, and brings it into view. A sheet holds the screen's bottom edge. Hung or docked,
// it's in the top layer over the page's header and bottom bar, so the island clips it where it
// passes under them, as the page's words do (DESIGN §8.4). A browser without the Popover API, as
// Safari 16, has no popover to work on: inspection.css hides them there with the panels, and the
// tables say what they would. A close-up, in a popover or the panel table, and an image report open
// in the fullscreen viewer, whose code loads on that first press (viewer-on-demand.ts), and the
// focus goes back to the close-up's panel, or to the link that opened it, as it closes (FR-13.4,
// FR-13.8). A report's image whose file didn't load says the report is unavailable, and counts as
// the report's failure, not a photo's (FR-13). Unmounted, as when it fails, it leaves the diagram
// as the server gave it.

/** A set of photos the viewer shows, with its words, and what a photo of it whose file didn't load is */
export type ViewerSet = {
  readonly photos: readonly GalleryPhoto[];
  readonly words: ViewerWords;
  /** The client error a photo of it whose file didn't load counts as (NFR-OBS-02) */
  readonly failure: Extract<ClientErrorCode, "PHOTO" | "REPORT">;
  /** What such a photo's tile says in the place of its alt text, if anything */
  readonly unavailable?: string;
};

export type InspectionEnhanceProps = {
  /** The diagram's id, its element's, which its parts' ids and anchor names start with */
  diagram: string;
  dir: "rtl" | "ltr";
  /** The close-ups the popovers and the panel table link to */
  closeups: ViewerSet;
  /** The official report's image, which the viewer shows alone, or null */
  report: ViewerSet | null;
};

/** The set the viewer shows, and the photo in view */
type Viewing = { readonly set: ViewerSet; readonly at: string };

/** A panel's popover */
const POPOVER = ".panel-popover";

export function InspectionEnhance({ diagram, dir, closeups, report }: InspectionEnhanceProps) {
  const { Viewer, open, setOpen, openedBy, show } = useViewerOnDemand();
  const [viewing, setViewing] = useState<Viewing | null>(null);
  /** The photos whose files didn't load, which show as neutral tiles */
  const [broken, setBroken] = useState<ReadonlySet<string>>(() => new Set());
  /** The room a popover docked under a narrow drawing takes, which the content under it gives */
  const [room, setRoom] = useState(0);
  /** Where the focus goes as the viewer closes */
  const finalFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const found = document.getElementById(diagram);
    if (found === null) return;
    /** The diagram, which the hoisted functions below measure and listen within */
    const root: HTMLElement = found;
    const buttons = [...root.querySelectorAll<HTMLButtonElement>("button[data-panel]")];
    const popovers = buttons.flatMap(({ popoverTargetElement }) =>
      popoverTargetElement instanceof HTMLElement ? [popoverTargetElement] : [],
    );
    /** The input behind the latest press or key, which a popover's opening and closing follow */
    let input: Input = "pointer";
    /** Whether a popover is showing in the place of another, which both do at once */
    let switching = false;
    /** The popover the island last fitted, so it brings each into view once, as it opens */
    let fitted: HTMLElement | null = null;

    // Without the Popover API no popover is open, and the selector would throw
    const popping = CSS.supports("selector(:popover-open)");
    const shown = () => (popping ? root.querySelector<HTMLElement>(`${POPOVER}:popover-open`) : null);
    const panelOf = (popover: Element) =>
      buttons.findIndex(({ popoverTargetElement }) => popoverTargetElement === popover);

    /** Makes the panel at index the group's one tab stop */
    function rove(index: number) {
      buttons.forEach((button, at) => {
        button.tabIndex = at === index ? 0 : -1;
      });
    }

    /**
     * Fits the open popover to where inspection.css places it, which its --popover-place says: hung
     * from its panel's pin, a caret on the pin; docked under the drawing, room for it under the
     * drawing, and brought into view as it opens; or a sheet along the screen's bottom edge
     */
    function fit() {
      const popover = shown();
      if (popover === null) {
        fitted = null;
        setRoom(0);
        return;
      }
      const panel = panelOf(popover);
      if (panel !== -1) rove(panel);
      const opened = popover !== fitted;
      fitted = popover;
      const place = getComputedStyle(popover).getPropertyValue("--popover-place").trim();
      // The popover grows from its top as it opens, so its top is where it will be
      const box = popover.getBoundingClientRect();
      clip(popover, place === "sheet" ? null : box);
      setRoom(place === "dock" ? box.top - root.getBoundingClientRect().bottom + popover.offsetHeight : 0);
      if (place === "pin") aim(popover, panel, box);
      else popover.removeAttribute("data-caret");
      if (place === "dock" && opened) {
        const instant = input === "keyboard" || matchMedia("(prefers-reduced-motion: reduce)").matches;
        popover.scrollIntoView({ block: "nearest", behavior: instant ? "instant" : "smooth" });
      }
    }

    /**
     * Clips a hung or docked popover where it passes under the page's header, or under what holds
     * the screen's bottom edge, which the root's scroll padding keeps clear (globals.css's
     * --page-end). A sheet, which has no box here, holds that edge itself.
     */
    function clip(popover: HTMLElement, box: DOMRect | null) {
      const header = document.querySelector("[data-site-header]")?.getBoundingClientRect().bottom ?? 0;
      const end =
        window.innerHeight - (parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0);
      lengthIn(popover, "--clip-top", box === null ? 0 : header - box.top);
      lengthIn(popover, "--clip-bottom", box === null ? 0 : box.bottom - end);
    }

    /** Points a hung popover's caret at its panel's pin, from the side the browser hung it on */
    function aim(popover: HTMLElement, panel: number, { top, left, width }: DOMRect) {
      // The panel's pin, its icon's plate and reading, as wide as the plate and level with its top
      const pin = root.querySelector(`.diagram-pin[data-panel="${buttons[panel]?.dataset.panel}"]`);
      if (pin === null) return;
      const icon = pin.getBoundingClientRect();
      // Mid-entrance it's scaled about its transform's origin, its caret once that's placed, so its
      // edge stands short of where it will be; and the caret stands inside its border
      const scale = width / popover.offsetWidth;
      const origin = parseFloat(getComputedStyle(popover).transformOrigin);
      const start = left - origin * (1 - scale) + popover.clientLeft;
      popover.style.setProperty("--caret-x", `${icon.left + icon.width / 2 - start}px`);
      popover.dataset.caret = top < icon.top ? "above" : "";
    }

    function onPanelKey(event: KeyboardEvent) {
      const index = buttons.indexOf(event.target as HTMLButtonElement);
      if (index === -1) return;
      const next = panelKey(event, dir, index);
      const button = next === null ? undefined : buttons[next];
      if (next === null || button === undefined) return;
      event.preventDefault();
      if (next === index) return;
      const following = shown() !== null;
      rove(next);
      button.focus();
      // An open popover follows the focus; the panel's own press opens it, so the browser knows the
      // panel opened it, and a press of the panel closes it as it would have
      if (following && button.popoverTargetElement?.matches(":popover-open") === false) button.click();
    }

    function onFocusIn({ target }: FocusEvent) {
      const index = buttons.indexOf(target as HTMLButtonElement);
      if (index !== -1) rove(index);
    }

    // The focus going to a control outside closes the open popover. A press on what takes no focus,
    // as Safari's links take none, gives it to the main around the drawing: the popover's light
    // dismiss judges a press, so a focus that goes around the drawing closes nothing
    function onFocusOut({ relatedTarget }: FocusEvent) {
      if (relatedTarget instanceof Node && !root.contains(relatedTarget) && !relatedTarget.contains(root)) {
        shown()?.hidePopover();
      }
    }

    function onBeforeToggle(event: Event) {
      const popover = event.target;
      if (!(popover instanceof HTMLElement) || !popover.matches(POPOVER)) return;
      if ((event as ToggleEvent).newState === "open") {
        // It grows from its middle until fit places its caret
        popover.style.removeProperty("--caret-x");
        popover.removeAttribute("data-caret");
        // A click that no press made, as the arrow keys', opens it before the other closes
        const before = shown();
        if (before !== null && before !== popover) switching = true;
      }
      // At once from the keyboard and in the place of another; a press that closes it lets it fade,
      // though the keyboard opened it
      popover.toggleAttribute("data-instant", input === "keyboard" || switching);
    }

    // A popover shown again as its close fades keeps its size, so no resize says it opened, and it
    // fits as it opens
    function onToggle(event: Event) {
      const popover = event.target;
      if (popover instanceof HTMLElement && popover.matches(POPOVER) && (event as ToggleEvent).newState === "open") {
        fit();
      }
    }

    const onKey = () => {
      input = "keyboard";
      switching = false;
    };
    // A press on another panel than the open popover's: the popover's light dismiss closes it before
    // the press's click opens the next, so the press says it, to show the one in the other's place
    const onPointer = ({ target }: PointerEvent) => {
      input = "pointer";
      const open = shown();
      const pressed = target instanceof Element ? target.closest("button[data-panel]") : null;
      switching =
        open !== null &&
        pressed instanceof HTMLButtonElement &&
        buttons.includes(pressed) &&
        pressed.popoverTargetElement !== open;
    };
    // A scroll moves an open popover with its panel's pin, or under the page's chrome, and a scroll
    // or the window's new size may take it over the pin or back under it, which the browser may
    // settle a frame or more after, so the island fits it each frame until it stands still
    let refit = 0;
    const onMove = () => {
      if (refit !== 0 || shown() === null) return;
      let last = NaN;
      const follow = () => {
        const popover = shown();
        if (popover === null) {
          refit = 0;
          return;
        }
        fit();
        const { top } = popover.getBoundingClientRect();
        refit = top === last ? 0 : requestAnimationFrame(follow);
        last = top;
      };
      refit = requestAnimationFrame(follow);
    };

    // The panel in focus, else the one open, as the island came in, or else the first
    const open = shown();
    const focused = buttons.indexOf(document.activeElement as HTMLButtonElement);
    rove([focused, open === null ? -1 : panelOf(open)].find((index) => index !== -1) ?? 0);
    const resize = new ResizeObserver(fit);
    resize.observe(root);
    for (const popover of popovers) resize.observe(popover);
    root.addEventListener("keydown", onPanelKey);
    root.addEventListener("focusin", onFocusIn);
    root.addEventListener("focusout", onFocusOut);
    root.addEventListener("beforetoggle", onBeforeToggle, true);
    root.addEventListener("toggle", onToggle, true);
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("scroll", onMove, { capture: true, passive: true });
    window.addEventListener("resize", onMove);
    return () => {
      resize.disconnect();
      cancelAnimationFrame(refit);
      root.removeEventListener("keydown", onPanelKey);
      root.removeEventListener("focusin", onFocusIn);
      root.removeEventListener("focusout", onFocusOut);
      root.removeEventListener("beforetoggle", onBeforeToggle, true);
      root.removeEventListener("toggle", onToggle, true);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("scroll", onMove, { capture: true });
      window.removeEventListener("resize", onMove);
      for (const button of buttons) button.removeAttribute("tabindex");
      for (const popover of popovers) {
        popover.removeAttribute("data-instant");
        popover.removeAttribute("data-caret");
        for (const name of ["--caret-x", "--clip-top", "--clip-bottom"]) popover.style.removeProperty(name);
      }
    };
  }, [diagram, dir]);

  useEffect(() => {
    function view(event: MouseEvent) {
      if (!followsOnPage(event) || !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[data-view-photo], a[data-view-report]");
      if (link === null) return;
      const set = link.dataset.viewReport === undefined ? closeups : report;
      const at = link.dataset.viewPhoto ?? set?.photos[0]?.id;
      if (set === null || at === undefined || !set.photos.some(({ id }) => id === at)) return;
      event.preventDefault();
      // A close-up in a popover goes with it, so the focus goes back to the popover's panel
      const popover = link.closest<HTMLElement>(POPOVER);
      const panel =
        popover === null ? null : document.querySelector<HTMLElement>(`[data-panel][popovertarget="${popover.id}"]`);
      finalFocus.current = panel ?? link;
      popover?.hidePopover();
      setViewing({ set, at });
      show(event);
    }
    document.addEventListener("click", view);
    return () => document.removeEventListener("click", view);
  }, [closeups, report, show]);

  return (
    <>
      {room > 0 ? <div aria-hidden="true" style={{ blockSize: room }} /> : null}
      {Viewer === null || viewing === null ? null : (
        <Viewer
          photos={photosOf(viewing.set, broken)}
          at={viewing.at}
          onAtChange={(at) => setViewing({ set: viewing.set, at })}
          input={openedBy}
          open={open}
          onOpenChange={setOpen}
          finalFocus={finalFocus}
          words={viewing.set.words}
          dir={dir}
          broken={broken}
          onBroken={(id) => {
            setBroken((known) => (known.has(id) ? known : new Set(known).add(id)));
            reportClientError(viewing.set.failure);
          }}
        />
      )}
    </>
  );
}

/** Sets a length in px a popover's styles read, or takes it away where it's none */
function lengthIn(element: HTMLElement, name: string, px: number) {
  if (px > 0) element.style.setProperty(name, `${px}px`);
  else element.style.removeProperty(name);
}

/** The set's photos as the viewer shows them, each whose file didn't load saying what the set says */
function photosOf({ photos, unavailable }: ViewerSet, broken: ReadonlySet<string>): readonly GalleryPhoto[] {
  if (unavailable === undefined) return photos;
  return photos.map((photo) => (broken.has(photo.id) ? { ...photo, alt: unavailable } : photo));
}
