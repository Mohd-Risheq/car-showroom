import { getTranslations } from "next-intl/server";
import { SectionFrame } from "@/features/car-page/ui/sections";
import { notFoundOnDeployments } from "@/lib/deployment";
import { Hydrated, SignalIsland } from "../islands";

// T-22's addition to the section lab (/[locale]/dev/sections/signal): a section on the first screen
// whose island calls notFound() as it renders. An island's boundary catches the island's own
// failures and passes Next.js's signals on, so the page shows Next.js's 404 rather than the
// section's line, and nothing reports a failure. tests/e2e/sections-lab.spec.ts drives it.

export default async function SectionsSignalLabPage() {
  notFoundOnDeployments();
  const t = await getTranslations();
  return (
    <main className="mx-auto flex max-w-content flex-col gap-section px-band py-12">
      <h1 className="type-head">Muftah dev: an island&apos;s signal (T-22)</h1>
      <Hydrated />
      <SectionFrame id="lab-signal" title="An island that calls notFound()">
        <SignalIsland island={{}} failure={t("car.sectionError")}>
          <p className="type-body">The section&apos;s static form</p>
        </SignalIsland>
      </SectionFrame>
    </main>
  );
}
