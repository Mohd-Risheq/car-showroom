import "server-only";
import { composeMessage, frameOf, type MessageFrame, type Placeholder } from "@/features/contact/domain/message";
import { type ContactPlan, contactPlan } from "@/features/contact/domain/plan";
import { type ContactQuestion, QUESTIONS } from "@/features/contact/domain/questions";
import { VIEWING_VALUES, type ViewingRequest } from "@/features/contact/domain/viewing";
import type { PublicCarDTO, PublicSettingsDTO } from "@/lib/db/public-dto";
import { formatQuantity, type UnitNames } from "@/lib/format/units";
import { openingHours } from "@/lib/hours/schedule";
import { carTitleIn } from "../domain/title";
import type { CarPageKey, Translate } from "../ui/translate";

// FR-25's contact on the car page, built on the server from the car, the dealer's settings and
// whether the site is a demo, so the page's parts render their controls from it: which controls
// show (plan.ts), the numbers they dial, and the messages they send, each the catalog's template in
// the page's language with the car's title, price, reference and canonical address (BR-13): Push to
// Start's, or the waiting list's on a reserved car (FR-09.8), and each quick question's. A viewing
// request is finished in the browser with the slot the visitor picks, so it goes as its template's
// frame, the values it knows and the opening hours its slots keep to (BR-32). A demo's page holds no
// number at all, as its controls show the message they would send (BR-14, Q-12).

/** The car's templates and the values each takes (DESIGN §9.3) */
const TEMPLATES = {
  "contact.whatsapp.template": ["title", "price", "ref", "url"],
  "contact.whatsapp.question": ["title", "price", "ref", "question", "url"],
  "contact.waitlist.template": ["title", "ref", "url"],
  "contact.viewing.template": VIEWING_VALUES,
} as const satisfies Partial<Record<CarPageKey, readonly Placeholder[]>>;

type Template = keyof typeof TEMPLATES;

/** The values a template takes */
type ValuesOf<Key extends Template> = (typeof TEMPLATES)[Key][number];

export type CarContact = {
  readonly plan: ContactPlan;
  /** The numbers the controls dial, none on a demo's page */
  readonly numbers: { readonly whatsapp: string | null; readonly phone: string | null } | null;
  /** Push to Start's message */
  readonly message: string;
  /** In FR-25's order */
  readonly questions: readonly ContactQuestion[];
  readonly viewing: ViewingRequest;
};

/** The dealer's settings the contact reads */
export type ContactSettings = Pick<PublicSettingsDTO, "whatsappE164" | "phoneE164" | "hours" | "ramadan" | "closures">;

type CarContactInput = {
  car: Pick<PublicCarDTO, "status" | "refCode" | "priceJod" | "modelYear" | "makeName" | "modelName" | "trim">;
  /** The page's canonical address */
  url: string;
  settings: ContactSettings;
  demo: boolean;
  names: UnitNames;
  t: Translate;
};

export function carContact({ car, url, settings, demo, names, t }: CarContactInput): CarContact {
  const { whatsappE164: whatsapp, phoneE164: phone } = settings;
  const listing = {
    title: carTitleIn(car, names.locale),
    price: formatQuantity(car.priceJod, "jod", names),
    ref: car.refCode,
    url,
  };
  const compose = <Key extends Template>(key: Key, values: Readonly<Record<ValuesOf<Key>, string>>) =>
    composeMessage(frame(t, key), values);
  return {
    plan: contactPlan({ status: car.status, whatsapp: whatsapp !== null, phone: phone !== null, demo }),
    numbers: demo ? null : { whatsapp, phone },
    message:
      car.status === "reserved"
        ? compose("contact.waitlist.template", listing)
        : compose("contact.whatsapp.template", listing),
    questions: QUESTIONS.map((question) => {
      const words = t(`contact.q.${question}`);
      return { question, words, message: compose("contact.whatsapp.question", { ...listing, question: words }) };
    }),
    viewing: {
      frame: frame(t, "contact.viewing.template"),
      values: { title: listing.title, ref: listing.ref, url },
      opening: openingHours(settings),
    },
  };
}

/** The frame of one of the car's templates in the page's language */
function frame<Key extends Template>(t: Translate, key: Key): MessageFrame<ValuesOf<Key>> {
  return frameOf((values) => t(key, values), TEMPLATES[key]);
}
