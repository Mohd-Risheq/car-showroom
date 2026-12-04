"use client";

import { type ComponentType, type MouseEvent, type ReactNode, useEffect, useState } from "react";
import { type Input, inputOfClick } from "@/components/ui/dialog-input";
import { CalendarBlankIcon } from "@/components/ui/icons/calendar-blank";
import { CaretRightIcon } from "@/components/ui/icons/caret-right";
import { ClipboardTextIcon } from "@/components/ui/icons/clipboard-text";
import { MapPinIcon } from "@/components/ui/icons/map-pin";
import { PhoneIcon } from "@/components/ui/icons/phone";
import { ReceiptIcon } from "@/components/ui/icons/receipt";
import { TagIcon } from "@/components/ui/icons/tag";
import { WhatsappLogoIcon } from "@/components/ui/icons/whatsapp-logo";
import { OpenStatusLine } from "@/features/shell/ui/opening-status";
import { track } from "@/lib/analytics/track";
import { onDemand } from "@/lib/on-demand";
import { whatsappHref } from "../domain/links";
import type { Question } from "../domain/questions";
import { CopyButton } from "./contact-preview";
import type { ContactQrProps } from "./contact-qr";
import type { Screen } from "./contact-screen";
import type { CarContactSheet, SiteContactWords } from "./contact-store";

// FR-25.3's More ways, ruled rows of an icon and a label over its detail: Call, with its number, and
// beside it on a desktop Copy; Request a viewing, with whether the showroom is open now, which leads
// to the picker; and the four quick questions, each opening WhatsApp with its message (BR-13). On a
// desktop the QR of Push to Start's WhatsApp link follows, its code loaded on its own. Each row
// counts its event as it opens its chat or call, or in a demo, which holds no number, the preview
// that stands in for it (FR-25.7, D-053). A link that leaves closes the overlay, at once where a
// key pressed it (DESIGN §4.2), so it is gone when the visitor comes back. The host gives a
// WhatsApp link its tab (contact-host.tsx).

/** The QR, its encoder with it, which only a desktop loads */
const loadQr = onDemand(() => import("./contact-qr").then(({ ContactQr }) => ContactQr), "CHUNK_CONTACT");

const QUESTION_ICONS: Record<Question, ComponentType<{ "aria-hidden": "true"; className: string }>> = {
  inspection: ClipboardTextIcon,
  negotiable: TagIcon,
  customs: ReceiptIcon,
  location: MapPinIcon,
};

/** A row: its icon, its words over their detail, and what ends it */
const ROW =
  "pressable flex min-h-16 min-w-0 flex-1 items-center gap-4 py-3 ps-1 pe-2 text-start text-ink hover:bg-surface-3 focus-visible:-outline-offset-2";

type MoreWaysProps = {
  sheet: CarContactSheet;
  words: SiteContactWords;
  /** When the overlay opened, which the open status reads */
  at: Date;
  desktop: boolean;
  /** Opens a view from a row, the row's key with it, which takes the focus back */
  onShow: (screen: Screen, row: string) => void;
  /** A row that leaves for a chat or a call, by the input that pressed it */
  onLeave: (input: Input) => void;
};

export function MoreWays({ sheet, words, at, desktop, onShow, onLeave }: MoreWaysProps) {
  const { plan, whatsapp, call, car } = sheet;
  const [Qr, setQr] = useState<ComponentType<ContactQrProps> | null>(null);
  const qr = desktop && plan.qr && whatsapp !== null;

  useEffect(() => {
    if (qr) loadQr((component) => setQr(() => component));
  }, [qr]);

  return (
    <div>
      <ul className="border-t border-line">
        {plan.call ? (
          <li className="flex items-center gap-2 border-b border-line">
            <Row
              row="call"
              icon={<PhoneIcon aria-hidden="true" className="size-icon-lg shrink-0 text-muted" />}
              label={words.call}
              detail={
                <bdi dir="ltr" className="figures">
                  {call?.shown ?? words.number}
                </bdi>
              }
              href={call?.href}
              onPress={(input) => {
                track("contact_call", car);
                if (call === null) onShow({ kind: "call" }, "call");
                else onLeave(input);
              }}
            />
            {desktop && call !== null ? (
              <CopyButton text={call.shown} label={sheet.words.copy} copied={sheet.words.copied} variant="quiet" />
            ) : null}
          </li>
        ) : null}
        <li className="flex border-b border-line">
          <Row
            row="viewing"
            icon={<CalendarBlankIcon aria-hidden="true" className="size-icon-lg shrink-0 text-muted" />}
            label={sheet.words.viewing}
            detail={
              <OpenStatusLine opening={sheet.viewing.opening} now={at} locale={sheet.locale} words={sheet.words} />
            }
            end={<CaretRightIcon aria-hidden="true" className="size-icon shrink-0 text-muted rtl:-scale-x-100" />}
            onPress={() => onShow({ kind: "picker" }, "viewing")}
          />
        </li>
        {sheet.questions.map(({ question, words: asked, message }) => {
          const Icon = QUESTION_ICONS[question];
          return (
            <li key={question} className="flex border-b border-line">
              <Row
                row={`question:${question}`}
                icon={<Icon aria-hidden="true" className="size-icon-lg shrink-0 text-muted" />}
                label={asked}
                end={<WhatsappLogoIcon aria-hidden="true" className="size-icon shrink-0 text-muted" />}
                href={whatsapp === null ? undefined : whatsappHref(whatsapp, message)}
                onPress={(input) => {
                  track("contact_whatsapp", car);
                  if (whatsapp === null) onShow({ kind: "preview", message }, `question:${question}`);
                  else onLeave(input);
                }}
              />
            </li>
          );
        })}
      </ul>
      {qr && Qr && whatsapp !== null ? (
        <Qr link={whatsappHref(whatsapp, sheet.message)} caption={sheet.words.qr} />
      ) : null}
    </div>
  );
}

type RowProps = {
  /** The row's key, by which Back finds it */
  row: string;
  icon: ReactNode;
  label: string;
  detail?: ReactNode;
  end?: ReactNode;
  /** Where the row leads, a link; a button where it opens a view */
  href?: string | undefined;
  /** Its press, by the input that made it */
  onPress: (input: Input) => void;
};

function Row({ row, icon, label, detail, end, href, onPress }: RowProps) {
  const press = (event: MouseEvent) => onPress(inputOfClick(event.nativeEvent));
  const content = (
    <>
      {icon}
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-medium">{label}</span>
        {detail ? <span className="type-small text-muted">{detail}</span> : null}
      </span>
      {end}
    </>
  );
  if (href === undefined) {
    return (
      <button type="button" data-contact-row={row} className={ROW} onClick={press}>
        {content}
      </button>
    );
  }
  return (
    <a href={href} rel="noreferrer" data-contact-row={row} className={ROW} onClick={press}>
      {content}
    </a>
  );
}
