// FR-25.1 and BR-13: a WhatsApp chat opens at wa.me, with the number in its path, E.164 without its
// plus, and the message as its text, encoded; a call dials the number as stored (FR-25.3). The
// numbers are VR-20's, which the settings' columns check.

/** The link that opens a WhatsApp chat with the number, the message written in it where there is one */
export function whatsappHref(e164: string, message?: string): string {
  const chat = `https://wa.me/${e164.slice(1)}`;
  return message === undefined ? chat : `${chat}?text=${encodeURIComponent(message)}`;
}

/** The link that calls the number */
export function telHref(e164: string): string {
  return `tel:${e164}`;
}
