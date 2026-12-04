import { closeIsolates } from "@/lib/i18n/bidi";

// BR-13: a contact message is a catalog template in the page's language with the car's values in its
// placeholders. The server writes the template with a private-use character in each placeholder's
// place and splits it there into the message's frame, its fixed text around the values, so a message
// is finished where its last value is known: in the browser, for the viewing slot a visitor picks.
// A message is at most 1,000 UTF-16 units, a string's length, which no count of its characters
// exceeds. Past that its free text is cut, the title first, then a question, then a wanted car's
// filters, each after its last word that fits, at a space and never at a no-break space, and marked
// with an ellipsis. The reference, the page's address and the template's own text are never cut.

/** BR-13's placeholders, as the catalog's contact templates name them */
export type Placeholder = "title" | "price" | "ref" | "url" | "slot" | "question" | "filters";

/**
 * A message's fixed text around its values, in a template literal's shape: text[0], the value of
 * names[0], text[1], and so on
 */
export type MessageFrame<Name extends Placeholder = Placeholder> = {
  readonly text: readonly string[];
  readonly names: readonly Name[];
};

/** BR-13: a message's most UTF-16 units, before its encoding */
export const MESSAGE_LIMIT = 1000;

/** The free text a long message cuts, in the order it cuts it */
const FREE: readonly Placeholder[] = ["title", "question", "filters"];

// The private-use characters a frame's placeholders take while the template is written, which no
// catalog holds (as SLOT, src/lib/i18n/slot.tsx): the first name's is U+E000, the next U+E001
const FIRST_MARK = 0xe000;
const PRIVATE_USE = /([\ue000-\uf8ff])/;

const ELLIPSIS = "…";

/** A word: the characters between two spaces, a no-break space joining its parts */
const WORD = /(?:\S|[\u00a0\u2007\u202f])+/g;

/** The frame of the template that `format` writes with the values of the names */
export function frameOf<Name extends Placeholder>(
  format: (values: Readonly<Record<Name, string>>) => string,
  names: readonly Name[],
): MessageFrame<Name> {
  const marks = Object.fromEntries(names.map((name, index) => [name, String.fromCharCode(FIRST_MARK + index)]));
  const parts = format(marks as Record<Name, string>).split(PRIVATE_USE);
  const text = parts.filter((_, index) => index % 2 === 0);
  const order = parts
    .filter((_, index) => index % 2 === 1)
    .map((mark) => names[mark.charCodeAt(0) - FIRST_MARK])
    .filter((name) => name !== undefined);
  if (text.length !== names.length + 1 || new Set(order).size !== names.length) {
    throw new Error(`A contact template holds each of its values once, and no other private-use character: ${names}`);
  }
  return { text, names: order };
}

/** The message the frame makes with the values, its free text cut where it runs past the limit */
export function composeMessage<Name extends Placeholder>(
  frame: MessageFrame<Name>,
  values: Readonly<Record<Name, string>>,
): string {
  const filled: Record<Name, string> = { ...values };
  const free = frame.names
    .filter((name) => FREE.includes(name))
    .sort((first, second) => FREE.indexOf(first) - FREE.indexOf(second));
  for (const name of free) {
    const over = write(frame, filled).length - MESSAGE_LIMIT;
    if (over <= 0) break;
    filled[name] = cut(filled[name], filled[name].length - over);
  }
  const message = write(frame, filled);
  if (message.length > MESSAGE_LIMIT) {
    throw new RangeError(`A message's fixed parts run past its ${MESSAGE_LIMIT} units: ${message.length}`);
  }
  return message;
}

/** The frame filled with the values, as a template literal fills its text */
function write<Name extends Placeholder>(
  { text, names }: MessageFrame<Name>,
  values: Readonly<Record<Name, string>>,
): string {
  return String.raw({ raw: text }, ...names.map((name) => values[name]));
}

/**
 * The value cut after its last word that fits in `length` units with the ellipsis, an isolate the
 * cut leaves open closed first, or the ellipsis alone where no word fits; the value itself where the
 * cut is no shorter
 */
function cut(value: string, length: number): string {
  let kept = ELLIPSIS;
  for (const { 0: word, index } of value.matchAll(WORD)) {
    const head = `${closeIsolates(value.slice(0, index + word.length))}${ELLIPSIS}`;
    if (head.length > length) break;
    kept = head;
  }
  return kept.length < value.length ? kept : value;
}
