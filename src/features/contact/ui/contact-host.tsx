"use client";

import { usePathname } from "next/navigation";
import { type ComponentType, Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { inputOfClick } from "@/components/ui/dialog-input";
import { track } from "@/lib/analytics/track";
import { onDemand } from "@/lib/on-demand";
import { CONTACT_EVENTS, type ContactEvent } from "../domain/events";
import { QUESTIONS } from "../domain/questions";
import type { ContactOverlayProps } from "./contact-overlay";
import {
  type ContactView,
  closeContact,
  contactState,
  DESKTOP,
  noContact,
  openContact,
  openFrom,
  type SiteContactWords,
  subscribeContact,
} from "./contact-store";

// FR-25's contact in the browser, which the public shell holds once, so it serves the car page and
// the footer on every page. The controls are the server's markup, links and buttons that work as
// they are, and the host hears them on the document:
// - Push to Start lights its ring as it is pressed (data-ignite, contact.css): on the pointer's press,
//   or on the click a key makes, and goes out again if the press turns into a scroll. The link opens
//   in the same activation, as nothing waits for the light (FR-25.1, FR-25.2). The mark comes off
//   as the light goes out, or as a navigation leaves the page, which keeps it out of sight for the
//   way back (React's Activity), so a page shown again doesn't light it again.
// - A contact control counts its event, with its car's id, without personal data (FR-25.7): a link
//   as it opens its chat or call, and a demo's button as it opens the preview in their place (D-053).
// - A WhatsApp link opens a tab of its own from 1024 px, so the car page stays, and the same tab on a
//   phone, which hands the chat to the app without leaving an empty tab behind (D-053).
// - A control marked data-contact-open opens the overlay, whose code loads with the first press, and
//   starts loading as a finger or the focus lands on one. Until the overlay opens, the control is
//   marked data-waiting, which keeps Push to Start's ring lit where the code is slow to come
//   (contact.css). A failed load opens nothing and counts (on-demand.ts). A press of the control
//   the overlay is open from closes it, and lights and counts nothing. The overlay closes with a
//   navigation too.

/** The overlay: More ways, the viewing request and the demo's previews (contact-overlay.tsx) */
const loadOverlay = onDemand(
  () => import("./contact-overlay").then(({ ContactOverlay }) => ContactOverlay),
  "CHUNK_CONTACT",
);

const VIEWS: ReadonlySet<string> = new Set<ContactView>([
  "more",
  "message",
  "call",
  ...QUESTIONS.map((question) => `question:${question}` as const),
]);

const isEvent = (value: string | null): value is ContactEvent => CONTACT_EVENTS.some((event) => event === value);
const isView = (value: string | null): value is ContactView => value !== null && VIEWS.has(value);

/** Lights Push to Start's ring from the start, a reflow between so a second press starts it again */
function ignite(control: Element): void {
  control.removeAttribute("data-ignite");
  control.getBoundingClientRect();
  control.setAttribute("data-ignite", "");
}

/** The control an event happened on, of those the selector names */
function controlOf(event: Event, selector: string): HTMLElement | null {
  return event.target instanceof Element ? event.target.closest<HTMLElement>(selector) : null;
}

type ContactHostProps = { words: SiteContactWords };

export function ContactHost({ words }: ContactHostProps) {
  const { sheet, request } = useSyncExternalStore(subscribeContact, contactState, noContact);
  const [Overlay, setOverlay] = useState<ComponentType<ContactOverlayProps> | null>(null);

  useEffect(() => {
    const prepare = () => loadOverlay((component) => setOverlay(() => component));

    function onPointerDown(event: PointerEvent) {
      if (!event.isPrimary || event.button !== 0) return;
      const pushToStart = controlOf(event, "[data-push-to-start]");
      if (pushToStart && !openFrom(pushToStart)) ignite(pushToStart);
      if (controlOf(event, "[data-contact-open]")) prepare();
    }

    function onPointerCancel(event: PointerEvent) {
      controlOf(event, "[data-push-to-start]")?.removeAttribute("data-ignite");
    }

    function onAnimationEnd(event: AnimationEvent) {
      if (event.animationName === "pts-out") {
        controlOf(event, "[data-push-to-start]")?.removeAttribute("data-ignite");
      }
    }

    function onFocusIn(event: FocusEvent) {
      if (controlOf(event, "[data-contact-open]")) prepare();
    }

    function onClick(event: MouseEvent) {
      const opener = controlOf(event, "button[data-contact-open]");
      if (opener && openFrom(opener)) {
        closeContact();
        return;
      }

      const pushToStart = controlOf(event, "[data-push-to-start]");
      // A key's click has no pointer press before it
      if (pushToStart && inputOfClick(event) === "keyboard") ignite(pushToStart);

      const control = controlOf(event, "[data-contact-event]");
      const counted = control?.getAttribute("data-contact-event") ?? null;
      const car = control?.closest("[data-car]")?.getAttribute("data-car");
      if (isEvent(counted) && car) track(counted, car);

      const desktop = matchMedia(DESKTOP).matches;
      const link = controlOf(event, "a[href]");
      if (link instanceof HTMLAnchorElement && link.href.startsWith("https://wa.me/")) {
        link.target = desktop ? "_blank" : "";
      }

      const view = opener?.getAttribute("data-contact-open") ?? null;
      if (opener && isView(view)) {
        const request = { view, trigger: opener, at: new Date(), input: inputOfClick(event), desktop };
        const doneWaiting = () => opener.removeAttribute("data-waiting");
        opener.setAttribute("data-waiting", "");
        loadOverlay((component) => {
          setOverlay(() => component);
          openContact(request);
          doneWaiting();
        }, doneWaiting);
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointercancel", onPointerCancel);
    document.addEventListener("animationend", onAnimationEnd);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointercancel", onPointerCancel);
      document.removeEventListener("animationend", onAnimationEnd);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("click", onClick);
    };
  }, []);

  // The control says whether what it opens is open
  useEffect(() => {
    const trigger = request?.trigger;
    trigger?.setAttribute("aria-expanded", "true");
    return () => trigger?.setAttribute("aria-expanded", "false");
  }, [request]);

  return (
    <>
      {/* The path is the request's on a page the build doesn't know the path of, as a 404's */}
      <Suspense fallback={null}>
        <CloseOnNavigation />
      </Suspense>
      {Overlay ? <Overlay request={request} sheet={sheet} words={words} onClose={closeContact} /> : null}
    </>
  );
}

/**
 * A navigation closes the overlay, the page it hung from gone, and puts out a ring the page it left
 * holds lit, whose end that page, out of sight, won't see
 */
function CloseOnNavigation() {
  const pathname = usePathname();
  useEffect(() => {
    closeContact();
    for (const lit of document.querySelectorAll("[data-push-to-start][data-ignite]")) {
      lit.removeAttribute("data-ignite");
    }
  }, [pathname]);
  return null;
}
