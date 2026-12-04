import { describe, expect, it } from "vitest";
import { contactPlan } from "@/features/contact/domain/plan";

// The contact a car page offers (FR-25.6, FR-09.8, FR-09.9, BR-14): Push to Start leads with
// WhatsApp, else a call, else the Visit page, with Call beside it where it isn't the lead itself; a
// reserved car keeps it all and a sold one none; the QR's WhatsApp link stays off a demo

const BOTH = { whatsapp: true, phone: true };
const NEITHER = { whatsapp: false, phone: false };

describe("contactPlan", () => {
  it("leads with WhatsApp, with Call beside it and the QR, on a car on sale or reserved (FR-09.8)", () => {
    for (const status of ["published", "reserved"] as const) {
      expect(contactPlan({ status, ...BOTH, demo: false })).toStrictEqual({ lead: "whatsapp", call: true, qr: true });
    }
  });

  it("offers no contact on a sold car's page (FR-09.9)", () => {
    for (const numbers of [BOTH, NEITHER]) {
      for (const demo of [false, true]) {
        expect(contactPlan({ status: "sold", ...numbers, demo })).toStrictEqual({ lead: null, call: false, qr: false });
      }
    }
  });

  it("falls back to a call without WhatsApp, and to the Visit page without a phone either (FR-25.6)", () => {
    expect(contactPlan({ status: "published", whatsapp: false, phone: true, demo: false })).toStrictEqual({
      lead: "call",
      call: false,
      qr: false,
    });
    expect(contactPlan({ status: "reserved", ...NEITHER, demo: false })).toStrictEqual({
      lead: "visit",
      call: false,
      qr: false,
    });
  });

  it("has no Call where there is WhatsApp and no phone", () => {
    expect(contactPlan({ status: "published", whatsapp: true, phone: false, demo: false })).toStrictEqual({
      lead: "whatsapp",
      call: false,
      qr: true,
    });
  });

  it("leaves out the QR in demo mode, whose WhatsApp link would leave the site (BR-14)", () => {
    expect(contactPlan({ status: "published", ...BOTH, demo: true })).toStrictEqual({
      lead: "whatsapp",
      call: true,
      qr: false,
    });
  });
});
