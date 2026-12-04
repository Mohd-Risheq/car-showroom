import type { PublicStatus } from "@/lib/db/public-dto";

// The contact a car page offers (FR-25, FR-09.8, FR-09.9). Push to Start leads with WhatsApp, which
// More ways, its questions and the viewing request write on too; without a WhatsApp number it calls,
// and without a phone either it links to the Visit page (FR-25.6). Call stands beside it where it
// isn't the lead itself. A reserved car keeps all of it, for the waiting list, and a sold car none,
// as Find a similar car takes Push to Start's place. The QR carries the WhatsApp link off the page,
// so a demo, whose contact never leaves the site, has none (BR-14).

export type ContactPlan = {
  /** Push to Start's action, none on a sold car */
  readonly lead: "whatsapp" | "call" | "visit" | null;
  /** A Call beside Push to Start */
  readonly call: boolean;
  /** The QR of the WhatsApp link, beside it on a desktop */
  readonly qr: boolean;
};

/** The car's status, whether the dealer's settings hold each number, and whether the site is a demo */
type ContactFacts = {
  readonly status: PublicStatus;
  readonly whatsapp: boolean;
  readonly phone: boolean;
  readonly demo: boolean;
};

const NONE: ContactPlan = { lead: null, call: false, qr: false };

export function contactPlan({ status, whatsapp, phone, demo }: ContactFacts): ContactPlan {
  if (status === "sold") return NONE;
  if (whatsapp) return { lead: "whatsapp", call: phone, qr: !demo };
  return { lead: phone ? "call" : "visit", call: false, qr: false };
}
