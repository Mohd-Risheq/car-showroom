import Link from "next/link";
import { buttonClasses } from "@/components/ui/button-classes";
import { labelLines } from "@/features/contact/domain/label";
import { cn } from "@/lib/class-names";
import type { PublicCarDTO } from "@/lib/db/public-dto";
import type { AppLocale } from "@/lib/i18n/locales";
import { similarCarsPath } from "../domain/similar";
import type { Translate } from "./translate";

// FR-09.9: a sold car's lead action, Find a similar car, which opens the inventory on cars of its
// body type within a fifth of its price. The title block holds it from 1024 px, the action bar below,
// and the running panel once the title block's has gone by, its label there in two halves, split
// where they balance, which the panel breaks onto two lines below 1440 px (contact.css).

type FindSimilarProps = {
  car: Pick<PublicCarDTO, "bodyType" | "priceJod">;
  locale: AppLocale;
  t: Translate;
  /** Its label in two halves, on one line until the running panel breaks it */
  split?: boolean;
  className?: string;
};

export function FindSimilar({ car, locale, t, split = false, className }: FindSimilarProps) {
  const label = t("car.findSimilar");
  const lines = split ? labelLines(label) : [label];
  return (
    <Link
      href={similarCarsPath(locale, car.bodyType, car.priceJod)}
      className={cn(buttonClasses({ variant: "primary" }), className)}
    >
      {lines.length === 1 ? (
        label
      ) : (
        <span className="similar-label">
          <span className="similar-line">{lines[0]}</span> <span className="similar-line">{lines[1]}</span>
        </span>
      )}
    </Link>
  );
}
