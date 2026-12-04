// FR-25.7's events, which a contact control counts as it is used, each with its car's id and no
// personal data (FR-47)

export const CONTACT_EVENTS = ["contact_whatsapp", "contact_call", "contact_viewing"] as const;

export type ContactEvent = (typeof CONTACT_EVENTS)[number];
