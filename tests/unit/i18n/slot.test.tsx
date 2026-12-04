import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { fillSlot, fillSlots, SLOT, slotAt } from "@/lib/i18n/slot";
import ar from "../../../messages/ar.json";
import en from "../../../messages/en.json";

// A message's values are text (next-intl), so markup that sits inside a sentence, such as a reference
// code in Martian Mono (DESIGN §9.5), goes in as SLOT, and fillSlot puts the markup in its place

describe("fillSlot", () => {
  it("puts the markup where the message holds the slot", () => {
    const html = renderToStaticMarkup(<p>{fillSlot(`Ref. ${SLOT}`, <bdi dir="ltr">MU-3HK8</bdi>)}</p>);
    expect(html).toBe('<p>Ref. <bdi dir="ltr">MU-3HK8</bdi></p>');
  });

  it("keeps the message's text on both sides of it", () => {
    const html = renderToStaticMarkup(<p>{fillSlot(`Battery health ${SLOT}%`, <span>91</span>)}</p>);
    expect(html).toBe("<p>Battery health <span>91</span>%</p>");
  });

  it("refuses a message without the slot, or with it twice, which would lose the markup or repeat it", () => {
    expect(() => fillSlot("Ref.", <b />)).toThrow(/once/);
    expect(() => fillSlot(`${SLOT} and ${SLOT}`, <b />)).toThrow(/once/);
  });

  it("is a character no catalog message holds", () => {
    for (const catalog of [ar, en]) expect(JSON.stringify(catalog)).not.toContain(SLOT);
  });
});

describe("fillSlots", () => {
  it("puts each piece of markup in its slot's place, the slots in either order", () => {
    const message = `Closed, opens ${slotAt(0)} ${slotAt(1)}`;
    const html = renderToStaticMarkup(<p>{fillSlots(message, ["today", <bdi key="time">14:00</bdi>])}</p>);
    expect(html).toBe("<p>Closed, opens today <bdi>14:00</bdi></p>");
    const turned = renderToStaticMarkup(<p>{fillSlots(`${slotAt(1)} to ${slotAt(0)}`, ["a", "b"])}</p>);
    expect(turned).toBe("<p>b to a</p>");
  });

  it("takes SLOT as the first place's slot", () => {
    expect(slotAt(0)).toBe(SLOT);
  });

  it("refuses a message missing a slot, or holding one twice", () => {
    expect(() => fillSlots(`${slotAt(0)} alone`, ["a", "b"])).toThrow(/once/);
    expect(() => fillSlots(`${slotAt(0)} ${slotAt(1)} ${slotAt(1)}`, ["a", "b"])).toThrow(/once/);
  });

  it("leaves a private-use character past its markup as text", () => {
    const html = renderToStaticMarkup(<p>{fillSlots(`${slotAt(0)}${slotAt(1)}`, ["a"])}</p>);
    expect(html).toBe(`<p>a${slotAt(1)}</p>`);
  });
});
