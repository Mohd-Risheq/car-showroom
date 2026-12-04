import { Fragment, type ReactNode } from "react";

// A message's values are text (next-intl), so markup that sits inside a sentence, such as a reference
// code in Martian Mono (DESIGN §9.5), goes in as SLOT, a private-use character that no catalog or
// dealer text holds, and fillSlot then puts the markup in its place. A message with more than one
// piece of markup, or with a value the browser knows only later, as the hour the showroom opens,
// takes slotAt(0), slotAt(1) and on, the next private-use characters, and fillSlots fills each.

const FIRST = 0xe000;

/** The value a message takes where its markup goes */
export const SLOT = String.fromCodePoint(FIRST);

/** The value a message takes for its markup at a place: SLOT at the first */
export function slotAt(place: number): string {
  return String.fromCodePoint(FIRST + place);
}

/** The message, written with SLOT as one of its values, with the markup in the slot's place */
export function fillSlot(message: string, markup: ReactNode): ReactNode {
  return fillSlots(message, [markup]);
}

/** The message, written with slotAt(0), slotAt(1) and on as its values, each piece of markup in its slot's place */
export function fillSlots(message: string, markup: readonly ReactNode[]): ReactNode {
  const pieces: ReactNode[] = [];
  const filled = new Set<number>();
  let text = "";
  for (const character of message) {
    const place = (character.codePointAt(0) ?? 0) - FIRST;
    if (place < 0 || place >= markup.length) {
      text += character;
      continue;
    }
    if (filled.has(place)) throw new Error(`A message takes markup when it holds the slot once: ${message}`);
    filled.add(place);
    pieces.push(text, markup[place]);
    text = "";
  }
  if (filled.size < markup.length) throw new Error(`A message takes markup when it holds the slot once: ${message}`);
  pieces.push(text);
  return (
    <>
      {pieces.map((piece, index) => (
        // The pieces never move, so their places are their keys
        <Fragment key={index}>{piece}</Fragment>
      ))}
    </>
  );
}
