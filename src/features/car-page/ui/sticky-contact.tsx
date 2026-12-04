import { Figures } from "@/components/ui/figures";
import { Quantity } from "@/components/ui/quantity";
import { PushToStart } from "@/features/contact/ui/push-to-start";
import type { PublicCarDTO } from "@/lib/db/public-dto";
import { formatQuantity, type UnitNames } from "@/lib/format/units";
import type { AppLocale } from "@/lib/i18n/locales";
import { fillSlot, SLOT } from "@/lib/i18n/slot";
import { carTitleIn } from "../domain/title";
import type { CarControls } from "../server/contact-parts";
import { FindSimilar } from "./find-similar";
import { StickyPanel } from "./sticky-panel";
import type { Translate } from "./translate";

// FR-25.8 and DESIGN §7.2.3's desktop sticky contact: from 1024 px, once the title block's actions
// have gone up under it, a panel hangs from the compact header over the facts' column, out to the
// screen's edge, on the header's --surface-1, so the two read as one band. It holds the car's title
// on a line, its price whole, its reference from 1440 px, and Push to Start at 44 px, or a sold
// car's Find a similar car (FR-09.9, D-053), whose labels take two lines below 1440 px, so the words
// beside them have room. While customs aren't paid, car.priceBeforeCustoms sits in full on a line of
// its own under the price, as the title block has it, sold or not (BR-45), and the panel grows to
// hold it (contact.css). It fades in, and while hidden it is out of the tab order (sticky-panel.tsx).
// Screen readers get the title and price as one sentence (car.stickyCta), with the unit's spoken
// name, then that a sold car is sold, as its struck price shows, then the note. It comes first in
// the article, so the focus reaches it right after the header. A scroll stops clear of it whether
// it shows or not, as a jump from the page's top shows it on the way down, and while it shows the
// English offer waits (globals.css).

type StickyContactProps = {
  car: Pick<
    PublicCarDTO,
    "status" | "priceJod" | "customsStatus" | "refCode" | "bodyType" | "modelYear" | "makeName" | "modelName" | "trim"
  >;
  locale: AppLocale;
  names: UnitNames;
  controls: CarControls;
  t: Translate;
};

export function StickyContact({ car, locale, names, controls, t }: StickyContactProps) {
  const title = carTitleIn(car, locale);
  const { lead } = controls;
  return (
    <StickyPanel>
      <div className="mx-auto grid max-w-content grid-cols-12 gap-x-gutter px-band">
        <div className="sticky-contact-bar col-span-5 col-start-8">
          <div className="min-w-0 flex-1">
            <p className="sr-only">
              {t("car.stickyCta", { title, price: formatQuantity(car.priceJod, "jod", names, "spoken") })}
            </p>
            {car.status === "sold" ? <p className="sr-only">{t("car.sold")}</p> : null}
            {/* The step on the row and the cut on its words: a step's text-wrap turns wrapping back
                on where it sits, which would undo the cut beside it */}
            <p aria-hidden="true" className="type-small">
              <span className="block truncate">{title}</span>
            </p>
            <p aria-hidden="true" className="flex items-baseline gap-2 type-body">
              <Price car={car} names={names} />
              <span className="hidden shrink-0 type-small text-muted xl:inline">
                {fillSlot(t("car.ref", { ref: SLOT }), <Figures>{car.refCode}</Figures>)}
              </span>
            </p>
            {car.customsStatus === "not_cleared" ? (
              <p className="sticky-note type-small text-muted">{t("car.priceBeforeCustoms")}</p>
            ) : null}
          </div>
          {lead === null ? (
            <FindSimilar car={car} locale={locale} t={t} split />
          ) : (
            <PushToStart lead={lead.kind} action={lead.action} label={lead.label} size="panel" />
          )}
        </div>
      </div>
    </StickyPanel>
  );
}

/** The price, muted and its figures struck through once the car is sold, as the title block's */
function Price({ car, names }: Pick<StickyContactProps, "car" | "names">) {
  if (car.status !== "sold") {
    return <Quantity value={car.priceJod} unit="jod" names={names} figures unitClassName="text-muted" />;
  }
  return (
    <s className="text-muted no-underline">
      <Quantity
        value={car.priceJod}
        unit="jod"
        names={names}
        figures
        amountClassName="line-through decoration-from-font"
      />
    </s>
  );
}
