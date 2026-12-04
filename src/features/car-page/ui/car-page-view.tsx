import { getTranslations } from "next-intl/server";
import { ContactSource } from "@/features/contact/ui/contact-source";
import type { PublicCarDTO } from "@/lib/db/public-dto";
import { getAppLocale, getUnitNames } from "@/lib/i18n/server";
import { type ContactSettings, carContact } from "../server/car-contact";
import { contactParts } from "../server/contact-parts";
import { CarActionBar } from "./car-action-bar";
import { CarFacts } from "./car-facts";
import { CarGallery } from "./car-gallery";
import { CarShare } from "./car-share";
import { EvidenceStrip } from "./evidence-strip";
import { InspectionTeaser } from "./inspection-teaser";
import { CarSections } from "./sections";
import { StickyContact } from "./sticky-contact";
import { TitleBlock } from "./title-block";

// SCR-03's car page (FR-09, DESIGN §7.2.3), fed by the public car, the page's address, the
// dealer's settings and whether the site is a demo, so the demo's route can show its own cars in it
// under its own addresses (FR-45.4a). Region A, the
// stage, splits from 1024 px: the gallery's column at the start, 7 of 12, which starts 32 px under
// the header and holds still there while the facts' column at the end, 5 of 12, scrolls past
// (SCR-03), except while the English offer shows (globals.css, D-049). The gallery's column is a
// container, whose width sets the stage's height (--stage-height). Phones stack them, the gallery
// first, its photo flush under the header (photo-gallery.tsx). The car's sections follow, a
// section's gap apart, in FR-09's order (sections.tsx), then Share ends the page, closer to the last
// of them than a section's gap, so it reads as the page's end rather than the footer's start
// (Region J); from 1440 px its row starts where the reading sections' words do. The page's lead
// stands a step above the site's (--car-lead-size). Below 1024 px the action bar holds the bottom
// of the screen (FR-02.2), and from 1024 px the sticky contact hangs from the header once the title
// block's actions have scrolled away (FR-25.8). The car's contact is built here, on the server, from
// the dealer's settings and whether the site is a demo (BR-14): the controls each part renders, and
// what the overlay shows, which the page hands the shell's host (contact-source.tsx). The article
// carries the car's id, which its contact events count (FR-25.7).

type CarPageViewProps = {
  car: PublicCarDTO;
  /** The page's canonical address, which Share and the contact's messages send (FR-09.11, BR-13) */
  url: string;
  /** The dealer's numbers and hours, which the car's contact reads */
  settings: ContactSettings;
  /** Whether the site is a demo, whose contact shows a preview in place of leaving it (BR-14) */
  demo: boolean;
};

export async function CarPageView({ car, url, settings, demo }: CarPageViewProps) {
  const [locale, names, t] = await Promise.all([getAppLocale(), getUnitNames(), getTranslations()]);
  const contact = carContact({ car, url, settings, demo, names, t });
  const { controls, sheet } = contactParts({ car, contact, locale, t });
  return (
    <article
      data-car={car.id}
      className="mx-auto flex max-w-content flex-col px-band pb-12 [--lead-size:var(--car-lead-size)] md:pb-24 lg:pt-8"
    >
      <StickyContact car={car} locale={locale} names={names} controls={controls} t={t} />
      {sheet === null ? null : <ContactSource sheet={sheet} />}
      <div className="flex flex-col gap-section">
        <div className="grid gap-y-6 lg:grid-cols-12 lg:gap-x-gutter">
          <div data-gallery-column className="lg:sticky lg:top-(--stage-top) lg:col-span-7 lg:self-start lg:@container">
            <CarGallery car={car} locale={locale} t={t} />
          </div>
          <div className="flex flex-col gap-10 lg:col-span-5 lg:gap-12">
            <TitleBlock car={car} locale={locale} names={names} url={url} controls={controls} t={t} />
            <CarFacts car={car} locale={locale} names={names} t={t} />
            <InspectionTeaser car={car} t={t} />
            <EvidenceStrip car={car} locale={locale} t={t} />
          </div>
        </div>
        <CarSections car={car} controls={controls} locale={locale} names={names} t={t} />
      </div>
      <div className="mt-16 xl:grid xl:grid-cols-12 xl:gap-x-gutter">
        <div className="flex flex-wrap gap-2 xl:col-span-8 xl:col-start-5">
          <CarShare car={car} locale={locale} url={url} t={t} variant="secondary" />
        </div>
      </div>
      <CarActionBar car={car} locale={locale} names={names} controls={controls} t={t} />
    </article>
  );
}
