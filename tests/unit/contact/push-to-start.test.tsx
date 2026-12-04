import { MapPinIcon, PhoneIcon, WhatsappLogoIcon } from "@phosphor-icons/react/ssr";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ringArcs } from "@/features/contact/domain/ring";
import { type ContactAction, ContactControl } from "@/features/contact/ui/contact-control";
import { PushToStart } from "@/features/contact/ui/push-to-start";
import { controlsIn, partOf } from "../../support/markup";

// DESIGN §5.8 and FR-25: Push to Start, as the server renders it, a link or a demo's button marked
// for the host to light (contact-control.tsx, contact-host.tsx): its dial, a ring of 12 arcs drawn
// twice, the track and the lights, each light with its place in the sequence, round the lead's
// glyph, and its label, in two halves the action bar can break onto two lines (B5)

const CHAT: ContactAction = {
  kind: "contact",
  href: "https://wa.me/962700000001?text=Hello",
  view: "message",
  event: "contact_whatsapp",
};

const render = (props: Partial<Parameters<typeof PushToStart>[0]> = {}) =>
  renderToStaticMarkup(<PushToStart lead="whatsapp" action={CHAT} label="Message on WhatsApp" size="lg" {...props} />);

/** The dial: the ring's two groups of arcs and the glyph */
const dialOf = (html: string) => partOf(html, /<span aria-hidden="true" class="pts-dial">([\s\S]*?)<\/span>/, "dial");

describe("Push to Start", () => {
  it("takes its size's class: 52 px where it leads, the running panel's, or the action bar's", () => {
    const classOf = (size: "lg" | "panel" | "bar") => controlsIn(render({ size }))[0]?.attributes.class;
    expect(classOf("lg")).toBe("pts pts-lg");
    expect(classOf("panel")).toBe("pts pts-panel");
    expect(classOf("bar")).toBe("pts pts-bar");
    expect(controlsIn(render({ className: "hidden lg:inline-flex" }))[0]?.attributes.class).toBe(
      "pts pts-lg hidden lg:inline-flex",
    );
  });

  it("draws its ring on its own 36-unit grid: 12 arcs unlit, then the same 12 lit in turn, 12 o'clock first", () => {
    const dial = dialOf(render());
    expect(dial).toContain('<svg viewBox="0 0 36 36" class="pts-ring">');
    const group = (name: string) => partOf(dial, new RegExp(`<g class="${name}">([\\s\\S]*?)</g>`), name);
    expect(Array.from(group("pts-track").matchAll(/<path d="([^"]*)"><\/path>/g), ([, d]) => d)).toStrictEqual(
      ringArcs(),
    );
    expect(
      Array.from(group("pts-lit").matchAll(/<path d="([^"]*)" style="--i:(\d+)"><\/path>/g), ([, d, place]) => [
        d,
        place,
      ]),
    ).toStrictEqual(ringArcs().map((arc, index) => [arc, String(index)]));
  });

  it("holds the lead's glyph in its dial, hidden from screen readers with the ring", () => {
    const glyphs = [
      ["whatsapp", WhatsappLogoIcon],
      ["call", PhoneIcon],
      ["visit", MapPinIcon],
    ] as const;
    for (const [lead, Glyph] of glyphs) {
      expect(dialOf(render({ lead })), lead).toContain(renderToStaticMarkup(<Glyph className="pts-glyph" />));
    }
  });

  it("names itself by its label, in two halves the bar can break, and a word alone whole", () => {
    expect(render()).toContain(
      '<span class="pts-label"><span class="pts-line">Message on</span> <span class="pts-line">WhatsApp</span></span>',
    );
    expect(render({ label: "راسلنا على واتساب" })).toContain(
      '<span class="pts-label"><span class="pts-line">راسلنا</span> <span class="pts-line">على واتساب</span></span>',
    );
    expect(render({ lead: "call", label: "Call" })).toContain('<span class="pts-label">Call</span>');
    expect(controlsIn(render())[0]?.text).toBe("Message on WhatsApp");
  });

  it("is marked for the host to light, as a link, a demo's button or the Visit page's link", () => {
    expect(controlsIn(render())[0]?.attributes["data-push-to-start"]).toBe("");
    const demo = controlsIn(render({ action: { ...CHAT, href: null } }))[0];
    expect(demo?.attributes).toMatchObject({ "data-push-to-start": "", "data-contact-open": "message" });
    const visit = controlsIn(render({ lead: "visit", action: { kind: "visit", href: "/en/visit" } }))[0];
    expect(visit?.attributes).toMatchObject({ "data-push-to-start": "", href: "/en/visit" });
  });
});

describe("a contact control", () => {
  const control = (action: ContactAction) =>
    controlsIn(renderToStaticMarkup(<ContactControl action={action}>Ask</ContactControl>))[0];

  it("is a link that counts its event, the host opening a chat in its own tab from 1024 px (FR-25.7)", () => {
    expect(control(CHAT)).toStrictEqual({
      tag: "a",
      attributes: { href: CHAT.href ?? "", rel: "noreferrer", "data-contact-event": "contact_whatsapp" },
      text: "Ask",
    });
  });

  it("is a button in a demo that opens the preview in a dialog, saying whether it is open (BR-14)", () => {
    expect(control({ ...CHAT, href: null, view: "question:customs" })).toStrictEqual({
      tag: "button",
      attributes: {
        type: "button",
        "data-contact-open": "question:customs",
        "data-contact-event": "contact_whatsapp",
        "aria-haspopup": "dialog",
        "aria-expanded": "false",
      },
      text: "Ask",
    });
  });

  it("is the Visit page's link where the dealer gives no number, which counts nothing (FR-25.6)", () => {
    expect(control({ kind: "visit", href: "/ar/visit" })).toStrictEqual({
      tag: "a",
      attributes: { href: "/ar/visit" },
      text: "Ask",
    });
  });
});
