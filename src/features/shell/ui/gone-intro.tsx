"use client";

import Link from "next/link";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { buttonClasses } from "@/components/ui/button-classes";
import type { AppLocale } from "@/lib/i18n/locales";
import { NotFoundIntro } from "./not-found-intro";

// DESIGN §7.2.11: the 404 of a car the site showed says that the car is no longer listed, and leads
// to similar cars, whose address only the page's result knows. The page's view, which the server
// renders, notes that address as it comes in, and not-found.tsx's view, which takes its place once
// the page runs (D-047), reads it as it renders. So the heading and the link are there from that
// view's first render, the keyboard's place among the view's controls carries across
// (not-found-focus.tsx), and nothing shifts. A 404 reached through a link inside the site renders
// not-found.tsx's view alone, under the site's 404 heading. Every 404 view heads itself here, so the
// car's 404 loads the site's 404's own client parts, the chunk every route has (D-053).

/** The inventory's address for cars like one that was here (similar.ts) */
type SimilarPath = `/${AppLocale}/cars?${string}`;

/** The similar cars' address the page's view noted, and the page's own */
let noted: { address: string; similar: SimilarPath } | null = null;

const here = () => window.location.pathname + window.location.search;
// A note is made before the view that reads it renders, and never changes under it
const unchanging = () => () => {};
const readNote = () => (noted?.address === here() ? noted.similar : null);
const nothingNoted = () => null;

type GoneIntroProps = {
  /** Cars like the one that was here, or null, from the page's result; left out, from the note */
  similar?: SimilarPath | null | undefined;
  labels: { notFound: string; notFoundBody: string; carGone: string; findSimilar: string };
};

/** A 404 view's heading: the site's, or a car's that was here with Find a similar car under it */
export function GoneIntro({ similar, labels }: GoneIntroProps) {
  const read = useSyncExternalStore(unchanging, readNote, nothingNoted);
  const gone = similar === undefined ? read : similar;

  useLayoutEffect(() => {
    if (similar !== undefined && similar !== null) noted = { address: here(), similar };
  }, [similar]);

  if (gone === null) return <NotFoundIntro title={labels.notFound} body={labels.notFoundBody} />;
  return (
    <>
      <NotFoundIntro title={labels.carGone} />
      <Link href={gone} className={buttonClasses({ variant: "primary", className: "self-start" })}>
        {labels.findSimilar}
      </Link>
    </>
  );
}
