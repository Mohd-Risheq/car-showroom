import { describe, expect, it } from "vitest";
import { screenOf } from "@/features/contact/ui/contact-screen";
import { sheetFor } from "../../support/car-contact";

// The view a control's ask opens in FR-25's overlay: More ways, a demo's preview of the message a
// control would send, Push to Start's or a question's, or Call's, which the footer opens on any page

const sheet = sheetFor(undefined, "en", { demo: true });

describe("the view a control opens", () => {
  it("is Call's preview, on any page, a car's or not", () => {
    expect(screenOf("call", sheet)).toStrictEqual({ kind: "call" });
    expect(screenOf("call", null)).toStrictEqual({ kind: "call" });
  });

  it("is More ways, or the preview of Push to Start's message, on a car's page", () => {
    expect(screenOf("more", sheet)).toStrictEqual({ kind: "more" });
    expect(screenOf("message", sheet)).toStrictEqual({ kind: "preview", message: sheet.message });
  });

  it("is the preview of a question's own message", () => {
    const customs = sheet.questions.find(({ question }) => question === "customs");
    expect(screenOf("question:customs", sheet)).toStrictEqual({ kind: "preview", message: customs?.message });
  });

  it("is none where the page holds no car's contact for it", () => {
    for (const view of ["more", "message", "question:inspection"] as const) expect(screenOf(view, null)).toBeNull();
  });
});
