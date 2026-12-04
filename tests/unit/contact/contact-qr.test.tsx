import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ContactQr } from "@/features/contact/ui/contact-qr";
import { encodeQr } from "@/lib/qr";
import { sheetFor } from "../../support/car-contact";
import { CATALOGS } from "../../support/catalogs";
import { partOf } from "../../support/markup";

// FR-25.3: a desktop's More ways carries Push to Start's WhatsApp link as a QR code, light modules on
// an --ink ground of their own, so it reads dark on light in the dark theme, with its caption; a
// link too long for any code shows none

const LINK = `https://wa.me/962700000001?text=${encodeURIComponent(sheetFor(undefined, "ar").message)}`;

describe("the QR", () => {
  it("draws the link's code, the ground in --ink and the modules in the page's ground, hidden from screen readers", () => {
    const html = renderToStaticMarkup(<ContactQr link={LINK} caption={CATALOGS.ar.contact.qr} />);
    const { size, path } = encodeQr(LINK);
    const svg = partOf(html, /(<svg[^>]*>[\s\S]*<\/svg>)/, "code");
    expect(svg).toMatch(
      new RegExp(`^<svg aria-hidden="true" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"`),
    );
    expect(svg).toContain(`<rect width="${size}" height="${size}" class="fill-ink"></rect>`);
    expect(svg).toContain(`<path d="${path}" class="fill-bg"></path>`);
    expect(html).toContain(`<figcaption class="type-small text-muted">${CATALOGS.ar.contact.qr}</figcaption>`);
  });

  it("shows nothing for a link too long for any code", () => {
    expect(renderToStaticMarkup(<ContactQr link={`${LINK}${"x".repeat(8000)}`} caption="QR" />)).toBe("");
  });
});
