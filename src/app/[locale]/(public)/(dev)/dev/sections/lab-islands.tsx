"use client";

import { notFound } from "next/navigation";

// The lab's islands, in the one lazy chunk that holds the marker, so a test can tell when that chunk
// is requested: one that comes in, one that throws as it renders, as an island with a bug would, and
// one that calls notFound(), a signal of Next.js's own that an island's boundary passes on

export function IslandIn({ text }: { text: string }) {
  return (
    <p data-lab-island="muftah-section-lab-island" className="type-body">
      {text}
    </p>
  );
}

export function IslandThatThrows(): never {
  throw new Error("The section lab's island throws on purpose");
}

export function IslandThatCallsNotFound(): never {
  notFound();
}
