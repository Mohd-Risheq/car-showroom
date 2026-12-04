// FR-25.3's quick questions, which More ways lists and the inspection section's line asks (FR-13.6),
// each its catalog's words (`contact.q.*`) and a message about the car that asks it (BR-13), which
// the car page builds on the server and hands its overlay

/** The quick questions, in FR-25's order */
export const QUESTIONS = ["inspection", "negotiable", "customs", "location"] as const;

export type Question = (typeof QUESTIONS)[number];

/** A quick question: its words, as More ways lists it, and the message that asks it */
export type ContactQuestion = { readonly question: Question; readonly words: string; readonly message: string };
