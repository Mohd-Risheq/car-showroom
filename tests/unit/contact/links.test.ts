import { describe, expect, it } from "vitest";
import { telHref, whatsappHref } from "@/features/contact/domain/links";

// FR-25.1 and BR-13: WhatsApp's link holds the number in wa.me's path, E.164 without its plus, and
// the message encoded as its text; a call's link dials the number as stored (FR-25.3)

/** A number no one has: Jordan gives out no mobile number under 70 */
const NUMBER = "+962700000001";

describe("whatsappHref", () => {
  it("puts the number without its plus in wa.me's path, and the message encoded as its text", () => {
    expect(whatsappHref(NUMBER, "Hello, ref MU-24Q7.")).toBe(
      "https://wa.me/962700000001?text=Hello%2C%20ref%20MU-24Q7.",
    );
  });

  it("encodes Arabic, a new line and the address's own signs, so the message arrives as written", () => {
    const message = "مرحبًا، رقم الإعلان MU-24Q7.\nhttps://muftah.example/ar/cars/a?b=1&c=2+3#d";
    const link = new URL(whatsappHref(NUMBER, message));
    expect(`${link.origin}${link.pathname}`).toBe("https://wa.me/962700000001");
    expect([...link.searchParams.keys()]).toStrictEqual(["text"]);
    expect(link.searchParams.get("text")).toBe(message);
    expect(link.hash).toBe("");
  });

  it("opens the chat alone where there is no message", () => {
    expect(whatsappHref(NUMBER)).toBe("https://wa.me/962700000001");
  });
});

describe("telHref", () => {
  it("dials the number as stored, with its plus", () => {
    expect(telHref(NUMBER)).toBe("tel:+962700000001");
  });
});
