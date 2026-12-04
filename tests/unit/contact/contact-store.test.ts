import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type CarContactSheet,
  type ContactRequest,
  closeContact,
  contactState,
  hideSheet,
  noContact,
  openContact,
  openFrom,
  showSheet,
  subscribeContact,
} from "@/features/contact/ui/contact-store";
import { sheetFor } from "../../support/car-contact";

// FR-25's overlay as the page's controls and the shell's host share it: the car page's contact while
// its page shows, the view a control asked for, and whether it is open from a control, which the
// shell's host reads to close it at the control's next press

/** A car page's sheet; each call makes another */
const sheet = (): CarContactSheet => sheetFor();

/** A control's ask, from the control */
const ask = (trigger: object, view: ContactRequest["view"] = "more"): ContactRequest => ({
  view,
  trigger: trigger as HTMLElement,
  at: new Date("2026-12-05T07:00:00Z"),
  input: "pointer",
  desktop: false,
});

afterEach(() => {
  closeContact();
  const shown = contactState().sheet;
  if (shown !== null) hideSheet(shown);
});

describe("the car page's contact", () => {
  it("is the page's while it shows, and goes with it", () => {
    const own = sheet();
    showSheet(own);
    expect(contactState().sheet).toBe(own);
    hideSheet(own);
    expect(contactState().sheet).toBeNull();
  });

  it("stays the page's that took the place of the one going, which may put its own first", () => {
    const leaving = sheet();
    const arriving = sheet();
    showSheet(leaving);
    showSheet(arriving);
    hideSheet(leaving);
    expect(contactState().sheet).toBe(arriving);
  });

  it("closes the overlay as it goes, the page the overlay hung from gone", () => {
    const own = sheet();
    showSheet(own);
    openContact(ask({}));
    hideSheet(own);
    expect(contactState()).toStrictEqual({ sheet: null, request: null });
  });
});

describe("a control's ask", () => {
  it("opens its view, and keeps it open at a second ask of the same control, as when two presses wait for the overlay's code", () => {
    const control = {};
    const first = ask(control);
    openContact(first);
    expect(contactState().request).toBe(first);
    const second = ask(control, "message");
    openContact(second);
    expect(contactState().request).toBe(second);
  });

  it("says whether it is open from a control, whose next press the host closes it at (contact-host.tsx)", () => {
    const control = {} as HTMLElement;
    expect(openFrom(control)).toBe(false);
    openContact(ask(control));
    expect(openFrom(control)).toBe(true);
    expect(openFrom({} as HTMLElement)).toBe(false);
    closeContact();
    expect(openFrom(control)).toBe(false);
  });

  it("takes the place of another control's", () => {
    openContact(ask({}));
    const other = ask({}, "call");
    openContact(other);
    expect(contactState().request).toBe(other);
  });

  it("is closed by a navigation or the overlay's own close, which tells no one when nothing is open", () => {
    const listener = vi.fn();
    const leave = subscribeContact(listener);
    openContact(ask({}));
    closeContact();
    closeContact();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(contactState().request).toBeNull();
    leave();
  });
});

describe("the store's listeners", () => {
  it("hear every change until they leave", () => {
    const listener = vi.fn();
    const leave = subscribeContact(listener);
    const own = sheet();
    showSheet(own);
    expect(listener).toHaveBeenCalledTimes(1);
    leave();
    hideSheet(own);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("start from nothing open on the server", () => {
    expect(noContact()).toStrictEqual({ sheet: null, request: null });
  });
});
