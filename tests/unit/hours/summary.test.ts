import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/format/calendar";
import { formatWeekday } from "@/lib/format/dates";
import { type OpeningHours, weekdayOf } from "@/lib/hours/schedule";
import { daysOf, summaryDay, WEEK, weekdayName, weekSummary } from "@/lib/hours/summary";
import type { WeeklyHours } from "@/lib/validation/settings";

// The week's hours in short (DESIGN §7.1.1, FR-27.1): runs of days side by side, Saturday first,
// that keep the same hours, the days by their names, and the day of the week today is on Amman's
// clock, three hours ahead of UTC

type Period = { open: string; close: string; overnight: boolean };
const period = (open: string, close: string, overnight = false): Period => ({ open, close, overnight });
const DAY = [period("09:00", "21:00")];
const FRIDAY = [period("14:00", "21:00")];

describe("weekSummary", () => {
  it("runs the days that keep the same hours together, Saturday first", () => {
    const week: WeeklyHours = { sat: DAY, sun: DAY, mon: DAY, tue: DAY, wed: DAY, thu: DAY, fri: FRIDAY };
    expect(weekSummary(week)).toStrictEqual([
      { first: "sat", last: "thu", hours: DAY },
      { first: "fri", last: "fri", hours: FRIDAY },
    ]);
  });

  it("keeps a day alone where its neighbours' hours differ, and runs closed days as hours do", () => {
    const week: WeeklyHours = {
      sat: DAY,
      sun: "closed",
      mon: "closed",
      tue: DAY,
      wed: FRIDAY,
      thu: DAY,
      fri: DAY,
    };
    expect(weekSummary(week)).toStrictEqual([
      { first: "sat", last: "sat", hours: DAY },
      { first: "sun", last: "mon", hours: "closed" },
      { first: "tue", last: "tue", hours: DAY },
      { first: "wed", last: "wed", hours: FRIDAY },
      { first: "thu", last: "fri", hours: DAY },
    ]);
  });

  it("puts a day's periods in the order they open, so a day that lists them the other way still runs", () => {
    const split = [period("10:00", "15:00"), period("20:30", "23:30")];
    const reversed = [period("20:30", "23:30"), period("10:00", "15:00")];
    const week: WeeklyHours = {
      sat: split,
      sun: reversed,
      mon: split,
      tue: split,
      wed: split,
      thu: split,
      fri: "closed",
    };
    expect(weekSummary(week)).toStrictEqual([
      { first: "sat", last: "thu", hours: split },
      { first: "fri", last: "fri", hours: "closed" },
    ]);
  });
});

describe("weekdayName", () => {
  it("names each day of the week in full, as a date that falls on it is named", () => {
    for (const locale of ["ar", "en"] as const) {
      for (let offset = 0; offset < WEEK.length; offset += 1) {
        const date = addDays("2026-12-03", offset);
        expect(weekdayName(weekdayOf(date), locale), `${locale} ${date}`).toBe(formatWeekday(date, locale));
      }
    }
    expect(WEEK.map((day) => weekdayName(day, "en"))).toStrictEqual([
      "Saturday",
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
    ]);
    expect(weekdayName("fri", "ar")).toBe("الجمعة");
  });
});

describe("daysOf", () => {
  it("lists a run's days from its first to its last", () => {
    expect(daysOf({ first: "sat", last: "thu", hours: DAY })).toStrictEqual(["sat", "sun", "mon", "tue", "wed", "thu"]);
    expect(daysOf({ first: "fri", last: "fri", hours: FRIDAY })).toStrictEqual(["fri"]);
  });
});

describe("summaryDay", () => {
  const week: WeeklyHours = { sat: DAY, sun: DAY, mon: DAY, tue: DAY, wed: DAY, thu: DAY, fri: FRIDAY };
  const opening: OpeningHours = {
    hours: week,
    ramadan: { start: "2027-02-08", end: "2027-03-09", hours: { ...week, fri: "closed" } },
    closures: [{ date: "2026-12-25" }],
  };

  it("is the day of the week a moment falls on in Amman", () => {
    expect(summaryDay(opening, new Date("2026-12-03T20:59:00Z"))).toBe("thu");
    expect(summaryDay(opening, new Date("2026-12-03T21:00:00Z"))).toBe("fri");
  });

  it("is none on a closure or inside Ramadan's range, whose hours the summary doesn't hold", () => {
    expect(summaryDay(opening, new Date("2026-12-25T12:00:00+03:00"))).toBeNull();
    expect(summaryDay(opening, new Date("2027-02-08T12:00:00+03:00"))).toBeNull();
    expect(summaryDay(opening, new Date("2027-03-09T23:59:00+03:00"))).toBeNull();
    expect(summaryDay(opening, new Date("2027-03-10T00:00:00+03:00"))).toBe("wed");
  });

  it("is the night before's while its overnight period is the one open, as the open-now line has it", () => {
    const late: OpeningHours = { ...opening, hours: { ...week, thu: [period("18:00", "02:00", true)], fri: "closed" } };
    // Friday 4 December in Amman: at 01:00 Thursday's period is open, and at 02:00 it has closed
    expect(summaryDay(late, new Date("2026-12-04T01:00:00+03:00"))).toBe("thu");
    expect(summaryDay(late, new Date("2026-12-04T02:00:00+03:00"))).toBe("fri");
    // A closure on the Thursday opens nothing that night
    const closed = { ...late, closures: [{ date: "2026-12-03" }] };
    expect(summaryDay(closed, new Date("2026-12-04T01:00:00+03:00"))).toBe("fri");
    // A closure on the Friday leaves the Thursday's period its night
    const closedNext = { ...late, closures: [{ date: "2026-12-04" }] };
    expect(summaryDay(closedNext, new Date("2026-12-04T01:00:00+03:00"))).toBe("thu");
    // A Thursday in Ramadan's range is Ramadan's, whose hours the summary doesn't hold
    const ramadan: OpeningHours = {
      ...late,
      ramadan: { start: "2026-12-03", end: "2026-12-03", hours: { ...week, thu: [period("20:00", "03:00", true)] } },
    };
    expect(summaryDay(ramadan, new Date("2026-12-04T01:00:00+03:00"))).toBeNull();
  });
});
