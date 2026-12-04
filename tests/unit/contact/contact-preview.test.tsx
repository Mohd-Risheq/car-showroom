import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CallPreview, MessagePreview } from "@/features/contact/ui/contact-preview";
import { DEMO_NUMBER } from "@/features/shell/domain/footer-contacts";
import { CATALOGS } from "../../support/catalogs";
import { controlsIn, decoded, partOf, textOf } from "../../support/markup";

// FR-25.5 and BR-14: a demo's preview of what a contact control would do. A message shows as the chat
// shows it once sent, its address free to wrap only after a slash or a hyphen, with Copy message
// and a note that says what the live site does; Call shows the masked number, tagged as the demo's.

const ADDRESS = "https://showroom.example/en/cars/2019-toyota-land-cruiser-gxr-mu-3hk8";
const MESSAGE = `Hello, I'm asking about the 2019 Toyota Land Cruiser.\nReference MU-3HK8.\n${ADDRESS}`;
const { demo, common } = CATALOGS.en;

const renderMessage = (message = MESSAGE) =>
  renderToStaticMarkup(
    <MessagePreview
      message={message}
      words={{ copyMessage: demo.copyMessage, copied: common.copied, contactPreview: demo.contactPreview }}
    />,
  );

/** The bubble's markup */
const bubbleOf = (html: string) => partOf(html, /<p class="contact-bubble[^"]*">([\s\S]*?)<\/p>/, "bubble");

/** The address's markup, in the bubble */
const addressOf = (html: string) =>
  partOf(bubbleOf(html), /<bdi dir="ltr" class="contact-address">([\s\S]*?)<\/bdi>/, "url");

describe("a message's preview", () => {
  it("quotes the message whole, its lines kept, in the chat's bubble", () => {
    const html = renderMessage();
    expect(html).toContain('<p class="contact-bubble type-body whitespace-pre-line">');
    expect(decoded(textOf(bubbleOf(html)))).toBe(MESSAGE);
  });

  it("sets the address left to right, free to wrap after a slash or a hyphen, never inside its scheme", () => {
    expect(addressOf(renderMessage()).split("<wbr/>")).toStrictEqual([
      "https://",
      "showroom.example/",
      "en/",
      "cars/",
      "2019-",
      "toyota-",
      "land-",
      "cruiser-",
      "gxr-",
      "mu-",
      "3hk8",
    ]);
  });

  it("takes an address on plain http, as a local build's, for an address too", () => {
    const local = ADDRESS.replace("https://showroom.example", "http://localhost:3000");
    expect(
      addressOf(renderMessage(MESSAGE.replace(ADDRESS, local)))
        .split("<wbr/>")
        .slice(0, 3),
    ).toStrictEqual(["http://", "localhost:3000/", "en/"]);
  });

  it("offers Copy message, its words spoken as they change, and says the live site sends it", () => {
    const html = renderMessage();
    expect(controlsIn(html).map(({ text }) => text)).toStrictEqual([demo.copyMessage]);
    // A polite live region, so a screen reader hears them turn to Copied
    expect(decoded(html)).toContain(`<span aria-live="polite">${demo.copyMessage}</span>`);
    expect(textOf(html)).toContain(demo.contactPreview);
  });
});

describe("Call's preview", () => {
  it("shows the masked number left to right in figures, tagged as the demo's, and says what the live site does", () => {
    for (const locale of ["ar", "en"] as const) {
      const words = CATALOGS[locale];
      const html = renderToStaticMarkup(
        <CallPreview words={{ number: DEMO_NUMBER, demoTag: words.demo.tag, callPreview: words.demo.callPreview }} />,
      );
      expect(html, locale).toContain(`<bdi dir="ltr" class="figures">${DEMO_NUMBER}</bdi>`);
      expect(textOf(html), locale).toContain(words.demo.tag);
      expect(textOf(html), locale).toContain(words.demo.callPreview);
    }
  });
});
