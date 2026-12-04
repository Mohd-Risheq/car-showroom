import Link from "next/link";
import type { ReactNode } from "react";
import type { SitePath } from "@/features/shell/domain/pages";
import type { ContactEvent } from "../domain/events";
import type { ContactView } from "./contact-store";

// A contact control as the server renders it, which works as it is and which the shell's host hears
// on the document (contact-host.tsx): a link that opens a chat or a call, or in a demo, where no
// number reaches the page, a button that opens the preview in its place (BR-14), each counting its
// event (FR-25.7, D-053); or the link to the Visit page where the dealer gives no number, which
// counts none (FR-25.6). The button says it opens a dialog, and the host says whether it is open.

/** What a contact control does */
export type ContactAction =
  | {
      readonly kind: "contact";
      /** The chat's or the call's link, none in a demo */
      readonly href: string | null;
      /** What a demo's button opens in its place */
      readonly view: ContactView;
      readonly event: ContactEvent;
    }
  | { readonly kind: "visit"; readonly href: SitePath };

type ContactControlProps = {
  action: ContactAction;
  /** Push to Start, which the host lights as it is pressed */
  pushToStart?: boolean;
  className?: string;
  children: ReactNode;
};

export function ContactControl({ action, pushToStart = false, className, children }: ContactControlProps) {
  const mark = pushToStart ? "" : undefined;
  if (action.kind === "visit") {
    return (
      <Link href={action.href} data-push-to-start={mark} className={className}>
        {children}
      </Link>
    );
  }
  if (action.href === null) {
    return (
      <button
        type="button"
        data-contact-open={action.view}
        data-contact-event={action.event}
        data-push-to-start={mark}
        aria-haspopup="dialog"
        aria-expanded="false"
        className={className}
      >
        {children}
      </button>
    );
  }
  return (
    <a
      href={action.href}
      rel="noreferrer"
      data-contact-event={action.event}
      data-push-to-start={mark}
      className={className}
    >
      {children}
    </a>
  );
}
