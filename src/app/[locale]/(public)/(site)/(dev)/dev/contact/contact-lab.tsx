import { carPageFor } from "@/features/car-page/server/car-page";
import { CarPageView } from "@/features/car-page/ui/car-page-view";
import { getInventoryIndex } from "@/features/inventory/server/inventory-index";
import { getDealerId } from "@/features/settings/server/dealer-id";
import { getSettings } from "@/features/settings/server/public-settings";
import { carPath } from "@/features/shell/domain/pages";
import type { PublicSettingsDTO } from "@/lib/db/public-dto";
import { getAppLocale } from "@/lib/i18n/server";
import { siteUrl } from "@/lib/site-url";

// T-23: a car's page as the site builds it, with the dealer's numbers a test gives and outside demo
// mode, which a build bakes in (D-053), so tests/e2e/contact.spec.ts tries the live contact on a
// build in demo mode, as CI's is: Push to Start's WhatsApp link (TC-25-1), and its call, or the
// Visit page, where the dealer gives no WhatsApp or no number (TC-25-5). The numbers are the tests',
// which no one has, as Jordan gives out no mobile number under 70. The car is the site's first for
// sale, and its page counts no view.

/** The dealer's numbers a lab page gives */
export type LabNumbers = Pick<PublicSettingsDTO, "whatsappE164" | "phoneE164">;

export async function ContactLab({ numbers }: { numbers: LabNumbers }) {
  const dealer = await getDealerId();
  const card = (await getInventoryIndex(dealer)).cards.find(({ status }) => status === "published");
  const result = card === undefined ? null : await carPageFor(card.slug);
  if (result?.kind !== "car") {
    return <p className="mx-auto max-w-content px-band py-12">No car for sale to try the contact on</p>;
  }
  const url = siteUrl(carPath(await getAppLocale(), result.car.slug));
  const settings = { ...(await getSettings(dealer)), ...numbers };
  return <CarPageView car={result.car} url={url} settings={settings} demo={false} />;
}
