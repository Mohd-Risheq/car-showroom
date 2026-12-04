// Reading a part's rendered markup in a unit test. A helper that finds nothing fails the test, so
// an assertion never passes on an empty read.

/** The markup of the first element with the tag */
export function element(html: string, tag: string): string {
  const found = new RegExp(`<${tag}[ >][\\s\\S]*?</${tag}>`).exec(html);
  if (found === null) throw new Error(`No <${tag}> in ${html}`);
  return found[0];
}

/** What the pattern's first group matches in the markup, named for the failure */
export function partOf(html: string, pattern: RegExp, name: string): string {
  const found = pattern.exec(html)?.[1];
  if (found === undefined) throw new Error(`No ${name} in ${html}`);
  return found;
}

/** An element's text, its tags taken out */
export const textOf = (html: string) => html.replace(/<[^>]*>/g, "");

/** A link or a button in the markup: its tag, its attributes and its text, their entities read */
export type Control = { tag: "a" | "button"; attributes: Readonly<Record<string, string>>; text: string };

/** The characters React writes as entities in markup */
const ENTITIES: Readonly<Record<string, string>> = {
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#x27;": "'",
  "&amp;": "&",
};

/** Text from markup, its entities read */
export const decoded = (text: string) =>
  text.replace(/&(?:lt|gt|quot|#x27|amp);/g, (entity) => ENTITIES[entity] ?? entity);

/** The markup's links and buttons, in order */
export function controlsIn(html: string): Control[] {
  return Array.from(
    html.matchAll(/<(a|button)\b([^>]*)>([\s\S]*?)<\/\1>/g),
    ([, tag, attributes = "", inner = ""]) => ({
      tag: tag === "a" ? "a" : "button",
      attributes: Object.fromEntries(
        Array.from(attributes.matchAll(/([\w:-]+)(?:="([^"]*)")?/g), ([, name = "", value = ""]) => [
          name,
          decoded(value),
        ]),
      ),
      text: decoded(textOf(inner)),
    }),
  );
}
