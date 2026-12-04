// Patterns the journeys match the page's words with: a text escaped for a pattern, a name that
// starts with a text, and a message from the catalogs with any text in its values' places.

/** The text, escaped for a pattern */
export const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A pattern for a name that starts with the text */
export const startingWith = (text: string) => new RegExp(`^${escaped(text)}`);

/** A pattern for the whole of a message, any text in each value's place */
export const messagePattern = (message: string) => new RegExp(`^${escaped(message).replace(/\\\{\w+\\\}/g, ".+")}$`);
