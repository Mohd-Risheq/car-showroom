import type { ComponentProps } from "react";
import { cn } from "@/lib/class-names";

// A frame that scrolls sideways when what it holds, such as a table, is wider than the screen, as
// DESIGN §7.2.3's panel table does on a phone. A table keeps each word whole when it sizes its
// columns (globals.css), so a table wider than its box goes in one. The frame takes focus, so a
// keyboard can scroll it in Safari, which doesn't focus a scroller of its own accord (axe's
// scrollable-region-focusable, WCAG 2.1.1), and as a region that takes focus it has a name. A frame
// asked to fade keeps room at its end, which a fade into the page's ground covers: while what it
// holds scrolls on under the fade, the fade says there's more, and at the end of the scroll it
// covers the room alone. The fade steps aside while the keyboard's focus is on what the frame
// holds, so it never covers a control in focus (WCAG 2.4.11). The fade lies inside the frame's box,
// clear of its focus ring, and over a classic scrollbar's end, as a fade held inside the scroll by
// position: sticky lands off the frame's end in Safari in Arabic (D-051).

type ScrollFrameProps = Omit<ComponentProps<"div">, "role" | "tabIndex" | "aria-label"> & {
  /** Names the frame for screen readers, from the catalog on a shipped screen */
  label: string;
  /** Fades the frame's end into the page's ground, the box round both taking the classes */
  fade?: boolean;
};

export function ScrollFrame({ label, className, fade = false, ...props }: ScrollFrameProps) {
  const frame = (
    <div
      {...props}
      role="region"
      aria-label={label}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a region that scrolls takes focus, so a keyboard can scroll it
      tabIndex={0}
      className={cn("overflow-x-auto", fade ? "peer pe-6" : className)}
    />
  );
  if (!fade) return frame;
  return (
    <div className={cn("relative", className)}>
      {frame}
      <span
        aria-hidden="true"
        className="scroll-fade pointer-events-none absolute inset-y-0 end-0 w-6 bg-linear-to-r from-transparent to-bg transition-opacity duration-(--dur-pop) ease-out peer-has-focus-visible:opacity-0 rtl:bg-linear-to-l"
      />
    </div>
  );
}
