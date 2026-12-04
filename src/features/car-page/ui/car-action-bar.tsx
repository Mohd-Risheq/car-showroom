import { PhoneIcon } from "@phosphor-icons/react/ssr";
import { Quantity } from "@/components/ui/quantity";
import { ContactControl } from "@/features/contact/ui/contact-control";
import { PushToStart } from "@/features/contact/ui/push-to-start";
import { ActionBar } from "@/features/shell/ui/action-bar";
import { cn } from "@/lib/class-names";
import type { PublicCarDTO } from "@/lib/db/public-dto";
import type { UnitNames } from "@/lib/format/units";
import type { AppLocale } from "@/lib/i18n/locales";
import type { CarControls } from "../server/contact-parts";
import { FindSimilar } from "./find-similar";
import type { Translate } from "./translate";

// FR-02.2's action bar on the car page, below 1024 px (DESIGN §7.1.1, §5.8): the car's price in
// Martian Mono at the lead step at the start, its unit muted at the body step, with
// car.priceBeforeCustoms beside it while customs aren't paid (BR-45). A sold car's bar holds its lead
// action alone, Find a similar car, across the bar (FR-09.9): beside the struck price it ran off a
// 360 px phone, and the title block shows the price struck through (D-049). Any other car's actions
// are Call, where it stands beside Push to Start, and Push to Start, the bar's one accent (FR-25).
// As the bar narrows its parts give way in turn, the actions first, in contact.css (B5, D-047,
// D-053): Push to Start's label takes two lines, then the button is 44 px with its label a step
// smaller, then Call's padding and the bar's gaps and gutters tighten, then Call stands its icon
// over its label, and only then does the price take a smaller step, sooner for a price of seven
// figures, as the highest a dealer can set is. Below 600 px the customs note, whole, takes lines of
// its own under the price, which the bar grows to hold. The figure and its unit never break, and
// every control stays 44 px or more.

/** The least price of seven figures, which the bar marks (bar-price-long) */
const SEVEN_FIGURES = 1_000_000;

type CarActionBarProps = {
  car: Pick<PublicCarDTO, "priceJod" | "customsStatus" | "bodyType">;
  locale: AppLocale;
  names: UnitNames;
  /** The car's contact controls (FR-25) */
  controls: CarControls;
  t: Translate;
};

export function CarActionBar({ car, locale, names, controls, t }: CarActionBarProps) {
  const { lead, call } = controls;
  // A sold car's, which has no Push to Start
  if (lead === null) return <ActionBar actions={<FindSimilar car={car} locale={locale} t={t} />} />;
  return (
    <ActionBar
      price={
        <p
          className={cn(
            "bar-price",
            car.priceJod >= SEVEN_FIGURES && "bar-price-long",
            "flex flex-wrap items-baseline gap-x-2 type-lead",
          )}
        >
          <Quantity
            value={car.priceJod}
            unit="jod"
            names={names}
            figures
            unitClassName="bar-unit text-muted type-body"
          />
          {car.customsStatus === "not_cleared" ? (
            <span className="bar-note type-small text-muted">{t("car.priceBeforeCustoms")}</span>
          ) : null}
        </p>
      }
      actions={
        <>
          {call === null ? null : (
            <ContactControl action={call.action} className="pressable bar-call">
              <span aria-hidden="true" className="bar-call-icon">
                <PhoneIcon className="size-icon" />
              </span>
              <span>{call.label}</span>
            </ContactControl>
          )}
          <PushToStart lead={lead.kind} action={lead.action} label={lead.label} size="bar" />
        </>
      }
    />
  );
}
