import { type AmmanClock, addDays, ammanClock } from "@/lib/format/calendar";
import { DAY_MINUTES, type OpeningHours, OPENS_WITHIN_DAYS, spansOn } from "./schedule";

// FR-25.4's viewing slots: the next 7 open days, looked for as far ahead as BR-32's next opening,
// each with its 1-hour slots inside its periods (BR-32). A period's slots start at its opening and
// step by the hour while the slot still ends by its close, so none spans a midday break (TC-27-5),
// and a remainder under an hour is left out. Today's slots start an hour from now at the soonest,
// time for the dealer to answer. An overnight period's slots stay with the day that opens it, though
// those past midnight fall on the next date. The days start with today's: the last hours of
// yesterday's overnight period offer none.

/** A day the visitor can pick and its slots, each slot's start on Amman's clock */
export type ViewingDay = { readonly date: string; readonly slots: readonly AmmanClock[] };

/** FR-25.4: the open days a viewing request offers */
export const VIEWING_DAYS = 7;

/** A slot's length, and the step between two slots' starts */
export const SLOT_MINUTES = 60;

/** The least time between now and the first slot */
export const NOTICE_MINUTES = 60;

export function viewingDays(opening: OpeningHours, now: Date): ViewingDay[] {
  const { date: today, minute } = ammanClock(now);
  const days: ViewingDay[] = [];
  for (let offset = 0; offset <= OPENS_WITHIN_DAYS && days.length < VIEWING_DAYS; offset += 1) {
    const date = addDays(today, offset);
    // The first start the notice allows, in minutes from this date's midnight
    const soonest = minute + NOTICE_MINUTES - offset * DAY_MINUTES;
    const slots = spansOn(opening, date).flatMap(({ open, close }) => {
      const starts: AmmanClock[] = [];
      for (let start = open; start + SLOT_MINUTES <= close; start += SLOT_MINUTES) {
        if (start >= soonest) starts.push(clockAt(date, start));
      }
      return starts;
    });
    if (slots.length > 0) days.push({ date, slots });
  }
  return days;
}

/** A start in minutes from a date's midnight, on Amman's clock: past midnight it is the next date's */
function clockAt(date: string, minutes: number): AmmanClock {
  return minutes < DAY_MINUTES ? { date, minute: minutes } : { date: addDays(date, 1), minute: minutes - DAY_MINUTES };
}
