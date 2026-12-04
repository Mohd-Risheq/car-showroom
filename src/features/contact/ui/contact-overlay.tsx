"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import type { Input } from "@/components/ui/dialog-input";
import { Figures } from "@/components/ui/figures";
import { CaretLeftIcon } from "@/components/ui/icons/caret-left";
import { fillSlot } from "@/lib/i18n/slot";
import { ContactPopover } from "./contact-popover";
import { CallPreview, MessagePreview } from "./contact-preview";
import { type Screen, screenOf } from "./contact-screen";
import { type CarContactSheet, type ContactRequest, DESKTOP, type SiteContactWords } from "./contact-store";
import { MoreWays } from "./more-ways";
import { type Choice, NO_CHOICE, ViewingPicker } from "./viewing-picker";

// FR-25's overlay, which the shell's host loads with the first press of a control that opens it
// (contact-host.tsx): More ways (FR-25.3), the viewing request's picker (FR-25.4), and a demo's
// previews of the message a control would send and of Call (FR-25.5, BR-14). Below 1024 px it is
// the bottom sheet, and from 1024 px a popover that hangs from its control (contact-popover.tsx).
// Which it is is settled as it opens, and a change of the screen's width closes it. A view can open
// another, with Back to return, which gives the focus back to the row that opened it and keeps the
// picker's choice. Each view takes the focus as it shows, its title, or the picker's first field as
// a form's does. A view's link that leaves closes it as the link was pressed, at once from a key
// (DESIGN §4.2). Closed, the overlay gives the focus back to its control, unless a navigation
// closed it, as the new page's heading takes the focus then (FR-02.4).

export type ContactOverlayProps = {
  /** The control's ask, none while the overlay is closed */
  request: ContactRequest | null;
  /** The car page's contact, none on another page */
  sheet: CarContactSheet | null;
  words: SiteContactWords;
  onClose: () => void;
};

/** A view, and the row of the view under it that opened it, which Back gives the focus to */
type Step = { readonly screen: Screen; readonly row: string | null };

/** What takes the focus once a view shows: its title, its first field, or the row Back returns to */
type Focus = "title" | "field" | { readonly row: string };

export function ContactOverlay({ request, sheet, words, onClose }: ContactOverlayProps) {
  const pathname = usePathname();
  // The ask the overlay shows, kept while it leaves; its views; the picker's choice; the page it
  // opened on; and how a view's link that leaves closed it, which the popover's way out follows
  const [shown, setShown] = useState<ContactRequest | null>(null);
  const [steps, setSteps] = useState<readonly Step[]>([]);
  const [choice, setChoice] = useState<Choice>(NO_CHOICE);
  const [openedOn, setOpenedOn] = useState(pathname);
  const [closing, setClosing] = useState<Input | null>(null);
  if (request !== null && request !== shown) {
    const screen = screenOf(request.view, sheet);
    setShown(request);
    setSteps(screen === null ? [] : [{ screen, row: null }]);
    setChoice(NO_CHOICE);
    setOpenedOn(pathname);
    setClosing(null);
  }

  const body = useRef<HTMLDivElement>(null);
  const focusNext = useRef<Focus | null>(null);
  const open = request !== null;

  // A screen that turns wider or narrower than 1024 px closes the overlay, made for the other
  useEffect(() => {
    if (!open) return;
    const query = matchMedia(DESKTOP);
    query.addEventListener("change", onClose);
    return () => query.removeEventListener("change", onClose);
  }, [open, onClose]);

  useLayoutEffect(() => {
    const focus = focusNext.current;
    focusNext.current = null;
    if (focus !== null && body.current !== null) focusTarget(body.current, focus)?.focus();
  }, [steps]);

  const step = steps.at(-1);
  if (shown === null || step === undefined) return null;

  function showView(screen: Screen, row: string) {
    focusNext.current = screen.kind === "picker" ? "field" : "title";
    setSteps((current) => [...current, { screen, row }]);
  }

  function back(row: string | null) {
    focusNext.current = row === null ? "title" : { row };
    setSteps((current) => current.slice(0, -1));
  }

  function leave(input: Input) {
    setClosing(input);
    onClose();
  }

  const { screen } = step;
  const frame = {
    title: titleOf(screen, sheet, words),
    description: screen.kind === "call" || sheet === null ? undefined : <ReadBack heading={sheet.heading} />,
    back:
      steps.length > 1 ? (
        <Button variant="quiet" icon={<CaretLeftIcon className="rtl:-scale-x-100" />} onClick={() => back(step.row)}>
          {words.back}
        </Button>
      ) : undefined,
    closeLabel: words.close,
    // Back to the control, on the page it opened on
    finalFocus: () => (pathname === openedOn && shown.trigger.isConnected ? shown.trigger : false),
  };
  const view = (
    <div ref={body}>
      <View
        screen={screen}
        sheet={sheet}
        words={words}
        request={shown}
        choice={choice}
        onChoose={setChoice}
        onShow={showView}
        onLeave={leave}
      />
    </div>
  );

  return shown.desktop ? (
    <ContactPopover
      {...frame}
      open={open}
      trigger={shown.trigger}
      input={shown.input}
      closing={closing}
      onClose={onClose}
    >
      {view}
    </ContactPopover>
  ) : (
    <BottomSheet
      {...frame}
      open={open}
      input={shown.input}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      {view}
    </BottomSheet>
  );
}

type ViewProps = {
  screen: Screen;
  sheet: CarContactSheet | null;
  words: SiteContactWords;
  request: ContactRequest;
  choice: Choice;
  onChoose: (choice: Choice) => void;
  onShow: (screen: Screen, row: string) => void;
  onLeave: (input: Input) => void;
};

/** The view's own content, under the overlay's title */
function View({ screen, sheet, words, request, choice, onChoose, onShow, onLeave }: ViewProps) {
  if (screen.kind === "call") return <CallPreview words={words} />;
  if (sheet === null) return null;
  switch (screen.kind) {
    case "more":
      return (
        <MoreWays
          sheet={sheet}
          words={words}
          at={request.at}
          desktop={request.desktop}
          onShow={onShow}
          onLeave={onLeave}
        />
      );
    case "picker":
      return (
        <ViewingPicker
          sheet={sheet}
          at={request.at}
          choice={choice}
          onChoose={onChoose}
          onPreview={(message) => onShow({ kind: "preview", message }, "send")}
          onLeave={onLeave}
        />
      );
    case "preview":
      return <MessagePreview message={screen.message} words={sheet.words} />;
  }
}

/** A view's title */
function titleOf(screen: Screen, sheet: CarContactSheet | null, words: SiteContactWords): string {
  if (screen.kind === "call" || sheet === null) return words.call;
  if (screen.kind === "more") return sheet.words.more;
  if (screen.kind === "picker") return sheet.words.viewing;
  return sheet.words.previewTitle;
}

/** The car a view is about, read back under its title: its title, then its reference */
function ReadBack({ heading }: { heading: CarContactSheet["heading"] }) {
  return (
    <>
      <span className="block">{heading.title}</span>
      <span className="block">{fillSlot(heading.ref, <Figures>{heading.code}</Figures>)}</span>
    </>
  );
}

/** What takes the focus inside the view: its title, its first field, or a row */
function focusTarget(view: HTMLElement, focus: Focus): HTMLElement | null {
  if (focus === "field") return view.querySelector("input");
  if (focus === "title") {
    // The overlay's title, which Base UI names its popup by
    const title = view.closest("[aria-labelledby]")?.getAttribute("aria-labelledby");
    return title ? document.getElementById(title) : null;
  }
  return view.querySelector(`[data-contact-row="${focus.row}"]`);
}
