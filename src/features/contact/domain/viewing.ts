import type { OpeningHours } from "@/lib/hours/schedule";
import type { MessageFrame } from "./message";

// FR-25.4's viewing request as the car page hands it to its overlay: contact.viewing.template's
// frame, the values the server knows, and the hours its slots keep to (BR-32), so the browser
// finishes the message with the slot the visitor picks (BR-13)

/** The values contact.viewing.template takes (DESIGN §9.3) */
export const VIEWING_VALUES = ["title", "ref", "slot", "url"] as const;

type ViewingValue = (typeof VIEWING_VALUES)[number];

/** A viewing request: its template's frame, the values it knows, and the hours its slots keep to */
export type ViewingRequest = {
  readonly frame: MessageFrame<ViewingValue>;
  readonly values: Readonly<Record<Exclude<ViewingValue, "slot">, string>>;
  /** Each closure its date alone */
  readonly opening: OpeningHours;
};
