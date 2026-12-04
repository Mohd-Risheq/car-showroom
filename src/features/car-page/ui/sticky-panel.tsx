"use client";

import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";

// The desktop sticky contact's frame (sticky-contact.tsx), which says when it shows: once the title
// block's actions have gone up under it, and not while they are still below the screen. An observer
// watches them with the screen's top cut down to the panel's bottom, which moves with the header's
// height and motion, so it is made again as the screen resizes or reduced motion changes. Below
// 1024 px the panel isn't drawn, whatever it says (contact.css). A page a client navigation left
// stays in the document out of sight, its effects stopped (React's Activity): its panel stops
// showing with them and marks itself away, so neither its room in the page's scrolling nor its
// hold on a short screen's header outlasts its page (globals.css, contact.css, D-049). The
// server's panel carries no mark, so it counts without JavaScript too.

/** Whether the newest of a batch saw the actions above the screen's cut top, the batch oldest first */
export function actionsPassed(
  entries: readonly Pick<IntersectionObserverEntry, "isIntersecting" | "boundingClientRect" | "rootBounds">[],
): boolean {
  const entry = entries.at(-1);
  if (entry === undefined || entry.isIntersecting) return false;
  return entry.boundingClientRect.top < (entry.rootBounds?.top ?? 0);
}

export function StickyPanel({ children }: { children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = panel.current;
    element?.removeAttribute("data-away");
    return () => element?.setAttribute("data-away", "");
  }, []);

  useEffect(() => {
    const element = panel.current;
    const actions = element?.closest("[data-car]")?.querySelector("[data-contact-anchor]");
    if (!element || !actions) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let observer: IntersectionObserver | undefined;

    const observe = () => {
      observer?.disconnect();
      const cut = Math.round(element.getBoundingClientRect().bottom);
      observer = new IntersectionObserver((entries) => element.toggleAttribute("data-shown", actionsPassed(entries)), {
        rootMargin: `${-cut}px 0px 0px`,
      });
      observer.observe(actions);
    };

    observe();
    addEventListener("resize", observe);
    motion.addEventListener("change", observe);
    return () => {
      observer?.disconnect();
      removeEventListener("resize", observe);
      motion.removeEventListener("change", observe);
      element.removeAttribute("data-shown");
    };
  }, []);

  return (
    <div ref={panel} data-sticky-contact className="sticky-contact">
      {children}
    </div>
  );
}
