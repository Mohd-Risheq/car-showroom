import { buttonClasses } from "@/components/ui/button-classes";
import { Figures } from "@/components/ui/figures";
import { PushToStart } from "@/features/contact/ui/push-to-start";
import { cn } from "@/lib/class-names";
import type { PublicCarDTO } from "@/lib/db/public-dto";
import type { UnitNames } from "@/lib/format/units";
import type { AppLocale } from "@/lib/i18n/locales";
import { fillSlot, SLOT } from "@/lib/i18n/slot";
import { carTitleLinesIn } from "../domain/title";
import type { CarControls } from "../server/contact-parts";
import { CarShare } from "./car-share";
import { FindSimilar } from "./find-similar";
import { PriceTag } from "./price-tag";
import type { Translate } from "./translate";

// FR-09's title block (DESIGN §7.2.3), in three groups: who the car is, its title as the page's h1
// with its reference at the body step, left to right in Martian Mono (§9.5), just under it; its
// price, set apart under them; and the car's actions under the price. A reserved or sold car's band
// shows above the title and comes after it in reading order, so a screen reader that jumps to the
// h1 still hears it before the price. A sold car's lead action is Find a similar car (FR-09.9),
// here from 1024 px and in the action bar below. Any other car's actions are Push to Start, at 52 px
// from 1024 px, as the action bar holds it below, and More ways where it leads to WhatsApp (FR-25),
// which opens its popover beside the actions, over the photo (data-contact-anchor), and shows itself
// pressed while it is open, hidden without the script that opens it. Share follows. From 1024 px it
// has a line of its own once the actions' row, a container from there, is --container-actions
// wide, room for More ways beside Push to Start, and in any row without script; in a narrower row,
// as at 1024 px, More ways starts the second line and Share follows it there, as below 1024 px. The
// quiet Share hangs into the margin by its own padding where it starts its line, so its icon lines
// up with the words above it.

type TitleBlockProps = {
  car: PublicCarDTO;
  locale: AppLocale;
  names: UnitNames;
  /** The car page's canonical address, which Share hands on */
  url: string;
  /** The car's contact controls (FR-25) */
  controls: CarControls;
  t: Translate;
};

export function TitleBlock({ car, locale, names, url, controls, t }: TitleBlockProps) {
  const { lead, more } = controls;
  return (
    <div className="flex flex-col">
      <CarTitle car={car} locale={locale} />
      <StatusBand status={car.status} t={t} />
      <p className="mt-2 type-body text-muted">
        {fillSlot(t("car.ref", { ref: SLOT }), <Figures>{car.refCode}</Figures>)}
      </p>
      <PriceTag car={car} locale={locale} names={names} t={t} className="mt-6 lg:mt-8" />
      {lead === null ? (
        <FindSimilar car={car} locale={locale} t={t} className="mt-4 hidden self-start lg:inline-flex" />
      ) : null}
      <div data-contact-anchor className="mt-4 flex flex-wrap items-center gap-2 lg:@container/actions">
        {lead === null ? null : (
          <PushToStart
            lead={lead.kind}
            action={lead.action}
            label={lead.label}
            size="lg"
            className="hidden lg:inline-flex"
          />
        )}
        {more === null ? null : (
          <button
            type="button"
            data-contact-open="more"
            aria-haspopup="dialog"
            aria-expanded="false"
            className={cn(
              buttonClasses({ variant: "secondary" }),
              "me-5 aria-expanded:border-ink aria-expanded:bg-surface-3 noscript:hidden lg:@min-actions/actions:me-0",
            )}
          >
            {more}
          </button>
        )}
        {/* Its own line from 1024 px in a row as wide as --container-actions, or without script,
            where More ways is hidden, and otherwise beside More ways, where there is one: below
            1024 px, and in a narrower row, as at 1024 px, where More ways starts the second line.
            It hangs wherever it starts its line: beside More ways, whose end margin makes the hang
            up, it stands where it would, and wrapped onto a line of its own, as in Arabic on a
            phone, it hangs there too */}
        <div
          className={cn(
            more === null
              ? "flex basis-full"
              : "contents lg:@min-actions/actions:flex lg:@min-actions/actions:basis-full noscript:lg:flex noscript:lg:basis-full",
            "[&>button]:-ms-3 [&>button]:ps-3",
          )}
        >
          <CarShare car={car} locale={locale} url={url} t={t} variant="quiet" />
        </div>
      </div>
    </div>
  );
}

/**
 * The model name at the display step, which sets model names (D-038), with the year and the make on
 * the line above it and the trim after it, both muted, so the name is the title's one line in ink:
 * the title's lines (carTitleLines), so read whole it is the car's title. A trim under an Arabic name
 * keeps clear of its descenders (--title-trim-gap).
 * From 1024 px the title is a container, whose width sets the room the model name takes (tokens.css,
 * D-049). The name is a container of its own, at its usual size, whose width narrows its letters at
 * every width, and a long name's further by its model (model-names.css); it is a block, so its own
 * line height sets its lines.
 */
function CarTitle({ car, locale }: Pick<TitleBlockProps, "car" | "locale">) {
  const { lead, model, trim } = carTitleLinesIn(car, locale);
  return (
    <h1 className="flex flex-col lg:@container/car-title">
      <span className="type-lead text-muted">{lead}</span>{" "}
      <span className="model-name">
        <span className="block type-display" data-model={car.modelKey}>
          {model}
        </span>
      </span>
      {trim === null ? null : (
        <>
          {" "}
          <span className="mt-(--title-trim-gap) type-lead text-muted">{trim}</span>
        </>
      )}
    </h1>
  );
}

/** A reserved car's band, on the --warn hatch, and a sold car's, on --surface-3 */
function StatusBand({ status, t }: { status: PublicCarDTO["status"]; t: Translate }) {
  if (status === "reserved") {
    return (
      <p className="order-first mb-6 hatch p-2">
        <span className="block bg-surface-1 px-3 py-2 type-body surface-edge">{t("car.reserved")}</span>
      </p>
    );
  }
  if (status === "sold") {
    return <p className="order-first mb-6 bg-surface-3 px-3 py-2 type-body surface-edge">{t("car.sold")}</p>;
  }
  return null;
}
