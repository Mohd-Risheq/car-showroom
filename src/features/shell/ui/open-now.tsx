"use client";

import { type ComponentType, useEffect, useRef, useState } from "react";
import { NEAR_SCREEN_MARGIN } from "@/lib/near-screen";
import { onDemand } from "@/lib/on-demand";
import type { OpenNowLineProps } from "./open-now-line";

// The footer's line that says whether the showroom is open now (FR-27.1, DESIGN §7.1.1). It reads
// the visitor's clock, so the browser alone writes it, in a row the server keeps for it, so nothing
// moves as it comes in. Its code loads once the footer comes within a screen of the view
// (near-screen.ts), and without script the row isn't there.

/** The line, with the clock it reads (open-now-line.tsx) */
const loadLine = onDemand(() => import("./open-now-line").then(({ OpenNowLine }) => OpenNowLine), "CHUNK_HOURS");

export function OpenNow(props: OpenNowLineProps) {
  const row = useRef<HTMLDivElement>(null);
  const [Line, setLine] = useState<ComponentType<OpenNowLineProps> | null>(null);

  useEffect(() => {
    const element = row.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        loadLine((component) => setLine(() => component));
      },
      { rootMargin: NEAR_SCREEN_MARGIN },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={row} className="flex min-h-11 items-center noscript:hidden">
      {Line ? <Line {...props} /> : null}
    </div>
  );
}
