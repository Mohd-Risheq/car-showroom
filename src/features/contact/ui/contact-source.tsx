"use client";

import { useLayoutEffect } from "react";
import { type CarContactSheet, hideSheet, showSheet } from "./contact-store";

// The car page's contact, which its overlay shows (contact-host.tsx), put where the host finds it
// while the page shows. A page a client navigation left stays in the document out of sight for the
// way back, its effects stopped (React's Activity), so its contact goes with it, and comes back
// with it; the page that takes its place may put its own first, which stays.

export function ContactSource({ sheet }: { sheet: CarContactSheet }) {
  useLayoutEffect(() => {
    showSheet(sheet);
    return () => hideSheet(sheet);
  }, [sheet]);
  return null;
}
