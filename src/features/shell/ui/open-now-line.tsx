"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { OpeningHours } from "@/lib/hours/schedule";
import { summaryDay } from "@/lib/hours/summary";
import type { AppLocale } from "@/lib/i18n/locales";
import { OpenStatusLine, type OpenStatusWords } from "./opening-status";

// The footer's open-now line (open-now.tsx): open now, or closed and when the showroom next opens,
// on the visitor's clock read by the minute, so the line turns as the showroom opens or closes while
// the page is open. It marks the week's run whose hours hold now (footer-hours.tsx): today's, or
// the night before's while a period it opened runs past midnight (summary.ts), on a day the usual
// week's hours hold.

export type OpenNowLineProps = { opening: OpeningHours; locale: AppLocale; words: OpenStatusWords };

const MINUTE = 60_000;

/** The minutes since the epoch on the visitor's clock */
const minuteNow = () => Math.floor(Date.now() / MINUTE);

/** Hears the clock often enough to catch each minute as it turns, and as the page shows again */
function subscribeMinute(onTick: () => void): () => void {
  const timer = setInterval(onTick, MINUTE / 4);
  document.addEventListener("visibilitychange", onTick);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onTick);
  };
}

export function OpenNowLine({ opening, locale, words }: OpenNowLineProps) {
  const line = useRef<HTMLSpanElement>(null);
  const minute = useSyncExternalStore(subscribeMinute, minuteNow);

  useEffect(() => {
    const today = summaryDay(opening, new Date(minute * MINUTE));
    const hours = line.current?.closest("[data-hours]");
    const run = today === null ? null : hours?.querySelector(`[data-days~="${today}"]`);
    run?.setAttribute("data-today", "");
    return () => run?.removeAttribute("data-today");
  }, [opening, minute]);

  return (
    <span ref={line}>
      <OpenStatusLine opening={opening} now={new Date(minute * MINUTE)} locale={locale} words={words} />
    </span>
  );
}
