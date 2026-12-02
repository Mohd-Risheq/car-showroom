import type { BodyType } from "@/lib/db/enums";
import { COUPE } from "./coupe";
import type { BodyDrawing } from "./drawing";
import { HATCHBACK } from "./hatchback";
import { PICKUP } from "./pickup";
import { SEDAN } from "./sedan";
import { SUV } from "./suv";
import { VAN } from "./van";

// DESIGN §3.7's body variants, which share the 13 panel ids: a car's drawing by its body type. Six
// bodies are drawn, so a convertible takes the coupe's, its roof a plain panel, and a truck the
// pickup's, its bed in the trunk's place.

/** Every drawing, by the body it draws */
export const DRAWINGS = {
  sedan: SEDAN,
  suv: SUV,
  hatchback: HATCHBACK,
  pickup: PICKUP,
  coupe: COUPE,
  van: VAN,
} as const satisfies Record<string, BodyDrawing>;

/** The drawing each body type takes */
const DRAWN_AS = {
  suv: "suv",
  sedan: "sedan",
  hatchback: "hatchback",
  pickup: "pickup",
  coupe: "coupe",
  convertible: "coupe",
  van: "van",
  truck: "pickup",
} as const satisfies Record<BodyType, keyof typeof DRAWINGS>;

/** The drawing of a car of the body type */
export function drawingFor(bodyType: BodyType): BodyDrawing {
  return DRAWINGS[DRAWN_AS[bodyType]];
}
