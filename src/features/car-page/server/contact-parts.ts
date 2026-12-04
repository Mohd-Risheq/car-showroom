import "server-only";
import { telHref, whatsappHref } from "@/features/contact/domain/links";
import type { ContactAction } from "@/features/contact/ui/contact-control";
import type { CarContactSheet, ContactWords } from "@/features/contact/ui/contact-store";
import type { Lead } from "@/features/contact/ui/push-to-start";
import { pagePath } from "@/features/shell/domain/pages";
import type { PublicCarDTO } from "@/lib/db/public-dto";
import { formatPhone } from "@/lib/format/phone";
import type { AppLocale } from "@/lib/i18n/locales";
import { SLOT, slotAt } from "@/lib/i18n/slot";
import { carTitleIn } from "../domain/title";
import type { Translate } from "../ui/translate";
import type { CarContact } from "./car-contact";

// The car page's contact as its parts render it (FR-25), from what carContact built: the controls
// the server renders, Push to Start, Call, More ways and FR-13.6's question, each a link, or a
// demo's button that shows the preview in its place (contact-control.tsx); and the overlay's sheet,
// which the page hands the browser while it shows (contact-source.tsx). The sheet goes only with
// a WhatsApp lead, as More ways, the viewing request and the previews of messages need it, and a
// call's preview doesn't.

/** A control and its words */
export type LabelledAction = { readonly action: ContactAction; readonly label: string };

export type CarControls = {
  /** Push to Start, and what it leads to; none on a sold car */
  readonly lead: (LabelledAction & { readonly kind: Lead }) | null;
  /** Call, beside Push to Start */
  readonly call: LabelledAction | null;
  /** More ways' words, where Push to Start leads to WhatsApp */
  readonly more: string | null;
  /** FR-13.6's question, where Push to Start leads to WhatsApp */
  readonly inspection: LabelledAction | null;
};

type ContactPartsInput = {
  car: Pick<PublicCarDTO, "id" | "refCode" | "modelYear" | "makeName" | "modelName" | "trim">;
  contact: CarContact;
  locale: AppLocale;
  t: Translate;
};

export function contactParts({ car, contact, locale, t }: ContactPartsInput): {
  controls: CarControls;
  sheet: CarContactSheet | null;
} {
  const { plan, numbers, message, questions } = contact;
  const whatsapp = numbers?.whatsapp ?? null;
  const phone = numbers?.phone ?? null;
  const call: ContactAction = {
    kind: "contact",
    href: phone === null ? null : telHref(phone),
    view: "call",
    event: "contact_call",
  };
  const chat = (text: string): string | null => (whatsapp === null ? null : whatsappHref(whatsapp, text));
  const asked = questions.find(({ question }) => question === "inspection");
  const leadsToChat = plan.lead === "whatsapp";

  return {
    controls: {
      lead: leadOf(plan.lead, { call, chat: chat(message), locale, t }),
      call: plan.call ? { action: call, label: t("contact.call") } : null,
      more: leadsToChat ? t("contact.more") : null,
      inspection:
        leadsToChat && asked !== undefined
          ? {
              action: {
                kind: "contact",
                href: chat(asked.message),
                view: "question:inspection",
                event: "contact_whatsapp",
              },
              label: asked.words,
            }
          : null,
    },
    sheet: leadsToChat
      ? {
          car: car.id,
          locale,
          plan,
          whatsapp,
          call: phone === null ? null : { href: telHref(phone), shown: formatPhone(phone) },
          message,
          questions,
          viewing: contact.viewing,
          heading: { title: carTitleIn(car, locale), ref: t("car.ref", { ref: SLOT }), code: car.refCode },
          words: contactWords(t),
        }
      : null,
  };
}

type LeadContext = { call: ContactAction; chat: string | null; locale: AppLocale; t: Translate };

/** Push to Start: a chat, a call or the Visit page (FR-25.6), as the plan has it */
function leadOf(lead: Lead | null, { call, chat, locale, t }: LeadContext): CarControls["lead"] {
  switch (lead) {
    case "whatsapp":
      return {
        kind: lead,
        action: { kind: "contact", href: chat, view: "message", event: "contact_whatsapp" },
        label: t("contact.cta"),
      };
    case "call":
      return { kind: lead, action: call, label: t("contact.call") };
    case "visit":
      return { kind: lead, action: { kind: "visit", href: pagePath(locale, "visit") }, label: t("visit.title") };
    case null:
      return null;
  }
}

/** The overlay's words, from the catalogs */
function contactWords(t: Translate): ContactWords {
  return {
    more: t("contact.more"),
    viewing: t("contact.viewing.label"),
    day: t("viewing.day"),
    time: t("viewing.time"),
    send: t("viewing.send"),
    none: t("viewing.none"),
    qr: t("contact.qr"),
    previewTitle: t("demo.previewTitle"),
    contactPreview: t("demo.contactPreview"),
    copyMessage: t("demo.copyMessage"),
    copy: t("common.copy"),
    copied: t("common.copied"),
    today: t("visit.today"),
    tomorrow: t("visit.tomorrow"),
    openNow: t("visit.openNow"),
    closedOpens: t("visit.closedOpens", { day: slotAt(0), time: slotAt(1) }),
    closed: t("visit.closedDay"),
    range: t("format.range", { from: slotAt(0), to: slotAt(1) }),
  };
}
