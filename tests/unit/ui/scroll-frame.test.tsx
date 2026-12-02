import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ScrollFrame } from "@/components/ui/scroll-frame";

// DESIGN §7.2.3: a table wider than the screen scrolls in a frame of its own, which a keyboard reaches
// (WCAG 2.1.1)

describe("ScrollFrame", () => {
  it("is a named region that takes focus and scrolls sideways", () => {
    const html = renderToStaticMarkup(
      <ScrollFrame label="Formats" className="w-16">
        <table />
      </ScrollFrame>,
    );
    expect(html).toContain('role="region"');
    expect(html).toContain('aria-label="Formats"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('class="overflow-x-auto w-16"');
    expect(html).not.toContain("scroll-fade");
  });

  it("fades its end into the ground where asked, over room it keeps there, so what scrolls on shows there's more, the fade stepping aside for the keyboard's focus in it", () => {
    const html = renderToStaticMarkup(
      <ScrollFrame label="Formats" className="w-16" fade>
        <table />
      </ScrollFrame>,
    );
    // Its box takes the frame's classes, and holds the frame and the fade over the frame's end
    expect(html).toMatch(
      /^<div class="relative w-16"><div role="region" aria-label="Formats" tabindex="0" class="([^"]*)">/,
    );
    // It keeps the room at its end, as a peer the fade watches
    expect(/class="(overflow-x-auto[^"]*)"/.exec(html)?.[1]?.split(" ")).toStrictEqual([
      "overflow-x-auto",
      "peer",
      "pe-6",
    ]);
    const fade = /<\/table><\/div><span aria-hidden="true" class="([^"]*)"><\/span><\/div>$/
      .exec(html)?.[1]
      ?.split(" ");
    expect(fade).toEqual(
      expect.arrayContaining(["scroll-fade", "pointer-events-none", "absolute", "inset-y-0", "end-0", "w-6"]),
    );
    // It steps aside while the keyboard's focus is on what the frame holds, not on the frame itself
    expect(fade).toEqual(expect.arrayContaining(["transition-opacity", "peer-has-focus-visible:opacity-0"]));
  });
});
