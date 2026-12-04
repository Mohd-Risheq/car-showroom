// How a dialog's open or close was asked for: a keyboard-driven change doesn't animate
// (DESIGN §4.2, --dur-instant), so a sheet, a popover or the fullscreen gallery opened or closed
// from the keyboard shows or leaves at once.

/** How a change was asked for */
export type Input = "keyboard" | "pointer";

/**
 * A click as the browser dispatches it, which says whether a pointer made it. React's click event
 * has no pointer type, so a React handler passes its nativeEvent, and the type refuses React's.
 */
export type Click = {
  readonly detail: number;
  readonly pointerType?: string | undefined;
  readonly nativeEvent?: never;
};

/**
 * The input behind a click: a key where no pointer made it, as each engine's click from a key says
 * by an empty pointer type, though Firefox's on a link counts a press as a pointer's does. A click
 * with no pointer type, as an older engine's, is a key where it counts no presses, as a key's does.
 */
export function inputOfClick({ detail, pointerType }: Click): Input {
  if (pointerType === undefined) return detail === 0 ? "keyboard" : "pointer";
  return pointerType === "" ? "keyboard" : "pointer";
}

/**
 * The input behind an open or close Base UI reports, a dialog's or a popover's, where its event
 * tells: Escape is a key and a press outside the dialog a pointer, and a press of the trigger or the
 * close button is a key when no pointer made its click (inputOfClick). Null where the event doesn't
 * tell, as for the close a drag's release asks for.
 */
export function inputOf({ reason, event }: { readonly reason: string; readonly event: Event }): Input | null {
  switch (reason) {
    case "escape-key":
      return "keyboard";
    case "outside-press":
      return "pointer";
    case "trigger-press":
    case "close-press":
      if (event instanceof KeyboardEvent) return "keyboard";
      return event instanceof MouseEvent ? inputOfClick(event) : "pointer";
    default:
      return null;
  }
}
