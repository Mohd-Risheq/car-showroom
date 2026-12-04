"use client";

import { Popover } from "@base-ui/react/popover";
import { type ReactNode, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { type Input, inputOf } from "@/components/ui/dialog-input";
import { XIcon } from "@/components/ui/icons/x";

// From 1024 px FR-25's overlay is a popover that hangs from the control that opened it (D-053). A
// control among the title block's actions opens it beside them, on their start side over the photo,
// centred on them and moved along that side only as far as keeps it on the screen under the header,
// so it covers neither Push to Start nor More ways and the page never scrolls. Any other control
// opens it under itself, or over itself where the screen has no room below, as the footer's does.
// It holds the focus as a dialog does, yet leaves the page free to scroll. It is as tall as the
// screen's room at most, and its view scrolls inside it. A press of its control closes it, through
// the host, so a press outside it on the control leaves it alone rather than close it and open it
// again. A key's open or close shows at once (DESIGN §4.2), as Base UI's own Escape does, and a
// pointer's takes --dur-pop, a close from a link in its view that leaves or from its control too.

type ContactPopoverProps = {
  open: boolean;
  /** The control the overlay opened from */
  trigger: HTMLElement;
  /** How the control was pressed */
  input: Input;
  /** How a link in its view that leaves was pressed, where one closed it */
  closing: Input | null;
  title: ReactNode;
  /** Under the title: the car the view is about */
  description?: ReactNode;
  /** The way back to the view before, on a row of its own over the title, the close button beside it */
  back?: ReactNode;
  closeLabel: string;
  onClose: () => void;
  finalFocus: Popover.Popup.Props["finalFocus"];
  children: ReactNode;
};

/** Beside the title block's actions: kept on their start side, moved along it to stay on screen */
const BESIDE = { side: "none", align: "shift" } as const;

/** The popover's distance from what it hangs from, in CSS pixels: --popover-gap */
const GAP = 12;

export function ContactPopover({
  open,
  trigger,
  input,
  closing,
  title,
  description,
  back,
  closeLabel,
  onClose,
  finalFocus,
  children,
}: ContactPopoverProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  // Whether a key opened it, or closed it, and how far down the header reaches as it opens
  const [keyed, setKeyed] = useState(false);
  const [headerEnd, setHeaderEnd] = useState(0);
  const [shown, setShown] = useState(false);
  if (open !== shown) {
    setShown(open);
    if (open) {
      setKeyed(input === "keyboard");
      setHeaderEnd(document.querySelector("[data-site-header]")?.getBoundingClientRect().bottom ?? 0);
    } else if (closing !== null) {
      setKeyed(closing === "keyboard");
    }
  }
  const actions = trigger.closest<HTMLElement>("[data-contact-anchor]");

  function onOpenChange(next: boolean, details: Popover.Root.ChangeEventDetails) {
    if (next) return;
    // The close's input, read for a press of the control too, at whose click the host closes it
    setKeyed(inputOf(details) === "keyboard");
    const { reason, event } = details;
    if (reason === "outside-press" && event.target instanceof Node && trigger.contains(event.target)) {
      details.cancel();
      return;
    }
    onClose();
  }

  const close = (
    <Popover.Close
      render={
        <Button variant="quiet" size="icon" aria-label={closeLabel}>
          <XIcon />
        </Button>
      }
    />
  );

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange} modal="trap-focus">
      <Popover.Portal>
        <Popover.Positioner
          anchor={actions ?? trigger}
          side={actions ? "inline-start" : "bottom"}
          align="center"
          sideOffset={GAP}
          collisionAvoidance={actions ? BESIDE : undefined}
          collisionPadding={{ top: headerEnd + GAP, right: GAP, bottom: GAP, left: GAP }}
          className="z-50"
        >
          <Popover.Popup
            initialFocus={heading}
            finalFocus={finalFocus}
            data-keyed={keyed || undefined}
            className="contact-popover flex max-h-(--available-height) w-105 max-w-(--available-width) flex-col border border-line bg-surface-2 text-ink shadow-overlay outline-none"
          >
            <div className="shrink-0 px-page pt-2">
              {back ? (
                <div className="-mx-3 flex items-center justify-between gap-4">
                  {back}
                  {close}
                </div>
              ) : null}
              <div className="flex items-start justify-between gap-4 py-2">
                <div className="flex min-w-0 flex-col gap-1 pt-2">
                  <Popover.Title ref={heading} tabIndex={-1} className="text-lg font-semibold public:type-lead">
                    {title}
                  </Popover.Title>
                  {description ? (
                    <Popover.Description className="type-small text-muted">{description}</Popover.Description>
                  ) : null}
                </div>
                {back ? null : <div className="-me-3">{close}</div>}
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-page pt-2 pb-page">{children}</div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
