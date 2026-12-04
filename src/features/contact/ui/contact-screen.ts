import type { CarContactSheet, ContactView } from "./contact-store";

// The views of FR-25's overlay (contact-overlay.tsx): More ways (FR-25.3), the viewing request's
// picker (FR-25.4), and a demo's previews, of the message a control would send and of Call (BR-14)

export type Screen =
  | { readonly kind: "more" }
  | { readonly kind: "picker" }
  | { readonly kind: "preview"; readonly message: string }
  | { readonly kind: "call" };

/** The view a control's ask opens, none where the page holds no car's contact for it */
export function screenOf(view: ContactView, sheet: CarContactSheet | null): Screen | null {
  if (view === "call") return { kind: "call" };
  if (sheet === null) return null;
  if (view === "more") return { kind: "more" };
  if (view === "message") return { kind: "preview", message: sheet.message };
  const asked = sheet.questions.find(({ question }) => view === `question:${question}`);
  return asked === undefined ? null : { kind: "preview", message: asked.message };
}
