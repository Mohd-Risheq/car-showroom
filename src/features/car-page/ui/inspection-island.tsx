"use client";

import { nearViewport } from "./near-viewport";

// FR-13's island beside the server's diagram (inspection-diagram.tsx), which loads its code near the
// screen (FR-09.7). The diagram works without it, every panel a tab stop that opens its popover; the
// island adds the keyboard's arrows over one tab stop, the popovers' instant switch and their caret,
// the phone's room under a docked popover, and the fullscreen viewer for a close-up or a report
// image (inspection-enhance.tsx). Its failure leaves the diagram as the server gave it.

export const InspectionIsland = nearViewport(
  async () => ({ default: (await import("./inspection-enhance")).InspectionEnhance }),
  "INSPECTION",
);
