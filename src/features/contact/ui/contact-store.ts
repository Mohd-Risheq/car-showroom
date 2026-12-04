import type { Input } from "@/components/ui/dialog-input";
import type { AppLocale } from "@/lib/i18n/locales";
import type { ContactPlan } from "../domain/plan";
import type { ContactQuestion, Question } from "../domain/questions";
import type { ViewingRequest } from "../domain/viewing";

// FR-25's overlay, as the page's controls and the shell's host share it (contact-host.tsx): which
// view a control asked for, and the control, which the overlay hangs from and gives the focus back
// to. The shell holds the one host, so the footer's controls reach it on every page, and the car
// page puts its contact here while it shows (contact-source.tsx). A module's state, not React's: the
// controls are the server's markup, and the host hears their presses on the document.

/** From 1024 px the overlay hangs from its control, and a WhatsApp chat opens in a tab of its own */
export const DESKTOP = "(min-width: 64rem)";

/** What a control opens: More ways, the preview of Push to Start's message or a question's, or Call's */
export type ContactView = "more" | "message" | "call" | `question:${Question}`;

/** A control's ask: the view, the control, and the moment, input and screen it came with */
export type ContactRequest = {
  readonly view: ContactView;
  readonly trigger: HTMLElement;
  /** When the control was pressed, which the viewing days and the open status read */
  readonly at: Date;
  /** A key's press shows the overlay at once (DESIGN §4.2) */
  readonly input: Input;
  /** From 1024 px the overlay hangs from the control, and on a narrower screen it is a sheet */
  readonly desktop: boolean;
};

/** The words of the overlay a car page opens, from the catalogs */
export type ContactWords = {
  readonly more: string;
  readonly viewing: string;
  readonly day: string;
  readonly time: string;
  readonly send: string;
  readonly none: string;
  readonly qr: string;
  readonly previewTitle: string;
  readonly contactPreview: string;
  readonly copyMessage: string;
  readonly copy: string;
  readonly copied: string;
  readonly today: string;
  readonly tomorrow: string;
  readonly openNow: string;
  /** visit.closedOpens, its day at slotAt(0) and its time at slotAt(1) */
  readonly closedOpens: string;
  /** visit.closedDay, where the showroom opens on none of the next 14 days */
  readonly closed: string;
  /** format.range, its start at slotAt(0) and its end at slotAt(1) */
  readonly range: string;
};

/** The words of the overlay any page opens: the demo's Call preview (BR-14), from the footer too */
export type SiteContactWords = {
  readonly call: string;
  readonly callPreview: string;
  readonly demoTag: string;
  readonly close: string;
  readonly back: string;
  /** Q-12's masked number */
  readonly number: string;
};

/** A car page's contact, as its overlay shows it (car-contact.ts builds it) */
export type CarContactSheet = {
  /** The car's id, which its events carry */
  readonly car: string;
  readonly locale: AppLocale;
  readonly plan: ContactPlan;
  /** The WhatsApp number, E.164; none on a demo's page, which shows its messages instead (BR-14) */
  readonly whatsapp: string | null;
  /** Call's link and its number as it shows; none on a demo's page */
  readonly call: { readonly href: string; readonly shown: string } | null;
  /** Push to Start's message */
  readonly message: string;
  /** In FR-25's order */
  readonly questions: readonly ContactQuestion[];
  readonly viewing: ViewingRequest;
  /** The car read back under each view's title: its title, and car.ref with its code at SLOT */
  readonly heading: { readonly title: string; readonly ref: string; readonly code: string };
  readonly words: ContactWords;
};

type ContactState = { readonly sheet: CarContactSheet | null; readonly request: ContactRequest | null };

const NOTHING: ContactState = { sheet: null, request: null };

let state = NOTHING;
const listeners = new Set<() => void>();

function update(next: Partial<ContactState>): void {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

/** useSyncExternalStore's subscribe */
export function subscribeContact(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** useSyncExternalStore's snapshot */
export const contactState = (): ContactState => state;

/** The server's snapshot: nothing open */
export const noContact = (): ContactState => NOTHING;

/** The car page's contact, while the page shows */
export function showSheet(sheet: CarContactSheet): void {
  update({ sheet });
}

/** The car page's contact gone with its page, unless another page's took its place */
export function hideSheet(sheet: CarContactSheet): void {
  if (state.sheet === sheet) update({ sheet: null, request: null });
}

/**
 * A control's ask, which shows its view, the same control's second too, as when two presses wait
 * for the overlay's code. The host closes the overlay at a press of the control it is open from.
 */
export function openContact(request: ContactRequest): void {
  update({ request });
}

/** Whether the overlay is open from the control */
export const openFrom = (trigger: Element): boolean => state.request?.trigger === trigger;

export function closeContact(): void {
  if (state.request !== null) update({ request: null });
}
