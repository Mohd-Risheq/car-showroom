import { MapPinIcon, PhoneIcon, WhatsappLogoIcon } from "@phosphor-icons/react/ssr";
import { cn } from "@/lib/class-names";
import { customProperties } from "@/lib/custom-properties";
import { labelLines } from "../domain/label";
import { RING_GRID, ringArcs } from "../domain/ring";
import { type ContactAction, ContactControl } from "./contact-control";

// DESIGN §5.8 and FR-25: Push to Start, a car's lead action, a --scan pill styled as a car's start
// button, with a ring of 12 arcs round the lead's glyph at its round end, which lights as it is
// pressed (contact.css, contact-host.tsx). It opens WhatsApp with the car's message, or calls where
// the dealer gives no WhatsApp number, or links to the Visit page where there is no number at all
// (FR-25.6), and in a demo shows the preview in their place (BR-14). It is 52 px where it leads, in
// the title block, 44 px in the desktop's running panel, its label there on two lines below 1440 px,
// and in the phone's action bar as tall as the bar's width allows, its label then on two lines,
// split where they balance (B5, label.ts). All of it is the server's markup, so the page's first
// load carries none of it.

/** What Push to Start leads to, which its glyph shows */
export type Lead = "whatsapp" | "call" | "visit";

const GLYPHS = { whatsapp: WhatsappLogoIcon, call: PhoneIcon, visit: MapPinIcon } as const;

const SIZES = { lg: "pts-lg", panel: "pts-panel", bar: "pts-bar" } as const;

/** The ring's arcs, the same for every Push to Start */
const ARCS = ringArcs();

type PushToStartProps = {
  lead: Lead;
  action: ContactAction;
  label: string;
  /**
   * 52 px, as it leads in the title block; 44 px in the running panel; or as tall as the action
   * bar's width allows
   */
  size: keyof typeof SIZES;
  className?: string;
};

export function PushToStart({ lead, action, label, size, className }: PushToStartProps) {
  const Glyph = GLYPHS[lead];
  const lines = labelLines(label);
  return (
    <ContactControl action={action} pushToStart className={cn("pts", SIZES[size], className)}>
      <span aria-hidden="true" className="pts-dial">
        <svg viewBox={`0 0 ${RING_GRID} ${RING_GRID}`} className="pts-ring">
          <g className="pts-track">
            {ARCS.map((arc) => (
              <path key={arc} d={arc} />
            ))}
          </g>
          <g className="pts-lit">
            {ARCS.map((arc, index) => (
              <path key={arc} d={arc} style={customProperties({ "--i": String(index) })} />
            ))}
          </g>
        </svg>
        <Glyph className="pts-glyph" />
      </span>
      {lines.length === 1 ? (
        <span className="pts-label">{label}</span>
      ) : (
        // Two halves, on one line until the bar breaks it, a space between them for both
        <span className="pts-label">
          <span className="pts-line">{lines[0]}</span> <span className="pts-line">{lines[1]}</span>
        </span>
      )}
    </ContactControl>
  );
}
