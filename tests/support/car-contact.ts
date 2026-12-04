import type { ContactSettings } from "@/features/car-page/server/car-contact";
import { carContact } from "@/features/car-page/server/car-contact";
import { contactParts } from "@/features/car-page/server/contact-parts";
import type { PublicCarDTO } from "@/lib/db/public-dto";
import type { AppLocale } from "@/lib/i18n/locales";
import { pageCopy } from "./page-copy.ts";
import { publicCar } from "./public-car.ts";

// A car page's contact in a unit test, as the page builds it on the server from the dealer's
// settings (car-contact.ts, contact-parts.ts): numbers no one has, as Jordan gives out no mobile
// number under 70, a week open 09:00 to 21:00 but on Friday, and one closure.

export const TEST_WHATSAPP = "+962700000001";
export const TEST_PHONE = "+962700000002";

/** The sample car's page, whose address the messages carry */
export const CAR_URL = "https://showroom.example/ar/cars/2019-toyota-land-cruiser-gxr-mu-3hk8";

const OPEN = [{ open: "09:00", close: "21:00", overnight: false }];

/** The week's hours, Saturday first */
export const TEST_WEEK = { sat: OPEN, sun: OPEN, mon: OPEN, tue: OPEN, wed: OPEN, thu: OPEN, fri: "closed" } as const;

export const TEST_SETTINGS: ContactSettings = {
  whatsappE164: TEST_WHATSAPP,
  phoneE164: TEST_PHONE,
  hours: TEST_WEEK,
  ramadan: null,
  closures: [{ date: "2026-12-25", note: { ar: "عطلة الميلاد", en: "Christmas Day" } }],
};

/** The dealer's settings a test changes, and whether the site is a demo */
export type ContactChanges = { settings?: Partial<ContactSettings>; demo?: boolean };

/** The car's contact parts in the language: its controls and its overlay's sheet */
export function contactPartsFor(
  car: PublicCarDTO = publicCar(),
  locale: AppLocale = "en",
  { settings, demo = false }: ContactChanges = {},
) {
  const { names, t } = pageCopy(locale);
  const contact = carContact({ car, url: CAR_URL, settings: { ...TEST_SETTINGS, ...settings }, demo, names, t });
  return contactParts({ car, contact, locale, t });
}

/** The car's contact controls in the language */
export const controlsFor = (car: PublicCarDTO = publicCar(), locale: AppLocale = "en", changes: ContactChanges = {}) =>
  contactPartsFor(car, locale, changes).controls;

/** The car's overlay sheet in the language, which a car whose Push to Start leads to WhatsApp has */
export function sheetFor(car: PublicCarDTO = publicCar(), locale: AppLocale = "en", changes: ContactChanges = {}) {
  const { sheet } = contactPartsFor(car, locale, changes);
  if (sheet === null) throw new Error("A car's sheet goes with a WhatsApp lead alone");
  return sheet;
}
