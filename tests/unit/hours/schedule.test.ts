import { describe, expect, it } from "vitest";
import { type OpeningHours, openingHours, openStatus, spansOn, weekdayOf, weekOn } from "@/lib/hours/schedule";
import type { WeeklyHours } from "@/lib/validation/settings";

// BR-32 and FR-27.1 on Amman's clock, three hours ahead of UTC. The week is the seed's and the
// SRS's default: Saturday to Thursday 09:00 to 21:00, and Friday 14:00 to 21:00. Ramadan 2027 runs
// from Monday 8 February to Tuesday 9 March, in two periods a day and closed on Fridays. TC-27-1,
// TC-27-2, TC-27-3 and TC-27-5 test this module, ahead of the Visit page (T-26) that shows it.

type Period = { open: string; close: string; overnight: boolean };
const period = (open: string, close: string, overnight = false): Period => ({ open, close, overnight });
const week = (day: Period[] | "closed", friday: Period[] | "closed" = day): WeeklyHours => ({
  sat: day,
  sun: day,
  mon: day,
  tue: day,
  wed: day,
  thu: day,
  fri: friday,
});

const WEEK = week([period("09:00", "21:00")], [period("14:00", "21:00")]);
const RAMADAN = {
  start: "2027-02-08",
  end: "2027-03-09",
  hours: week([period("10:00", "15:00"), period("20:30", "23:30")], "closed"),
};
const OPENING: OpeningHours = {
  hours: WEEK,
  ramadan: RAMADAN,
  closures: [{ date: "2026-12-25" }, { date: "2027-01-01" }],
};

/** A moment given as Amman's wall clock */
const at = (time: string) => new Date(`${time}+03:00`);

describe("openingHours", () => {
  it("takes the settings' week, Ramadan and closures' dates, leaving out what BR-32 doesn't read", () => {
    const note = { ar: "عطلة الميلاد", en: "Christmas Day" };
    const settings = { hours: WEEK, ramadan: RAMADAN, closures: [{ date: "2026-12-25", note }] };
    expect(openingHours(settings)).toStrictEqual({ hours: WEEK, ramadan: RAMADAN, closures: [{ date: "2026-12-25" }] });
  });
});

describe("weekdayOf", () => {
  it("names a date's day of the schedule's week", () => {
    expect(weekdayOf("2026-10-24")).toBe("sat");
    expect(weekdayOf("2026-10-18")).toBe("sun");
    expect(weekdayOf("2026-10-23")).toBe("fri");
  });
});

describe("weekOn", () => {
  it("reads Ramadan's week from its first date to its last, and the usual week around them", () => {
    expect(weekOn(OPENING, "2027-02-07")).toEqual({ hours: WEEK, ramadan: false });
    expect(weekOn(OPENING, "2027-02-08")).toEqual({ hours: RAMADAN.hours, ramadan: true });
    expect(weekOn(OPENING, "2027-03-09")).toEqual({ hours: RAMADAN.hours, ramadan: true });
    expect(weekOn(OPENING, "2027-03-10")).toEqual({ hours: WEEK, ramadan: false });
  });

  it("reads the usual week when there is no Ramadan schedule", () => {
    expect(weekOn({ ...OPENING, ramadan: null }, "2027-02-13")).toEqual({ hours: WEEK, ramadan: false });
  });
});

describe("spansOn", () => {
  it("gives a date's periods in minutes from its midnight", () => {
    expect(spansOn(OPENING, "2026-10-18")).toEqual([{ open: 540, close: 1260 }]);
    expect(spansOn(OPENING, "2026-10-23")).toEqual([{ open: 840, close: 1260 }]);
  });

  it("gives none on a closure, which overrides the week", () => {
    expect(spansOn(OPENING, "2026-12-25")).toEqual([]);
    expect(spansOn(OPENING, "2027-01-01")).toEqual([]);
  });

  it("gives none on a closed day", () => {
    expect(spansOn(OPENING, "2027-02-12")).toEqual([]);
  });

  it("puts the earlier period first, however the settings list them", () => {
    const reversed = week([period("20:30", "23:30"), period("10:00", "15:00")]);
    expect(spansOn({ ...OPENING, hours: reversed }, "2026-10-18")).toEqual([
      { open: 600, close: 900 },
      { open: 1230, close: 1410 },
    ]);
  });

  it("runs an overnight period's close into the next day", () => {
    const late = week([period("18:00", "02:00", true)]);
    expect(spansOn({ ...OPENING, hours: late }, "2026-10-22")).toEqual([{ open: 1080, close: 1560 }]);
  });
});

describe("openStatus", () => {
  it("is closed on a Friday morning and opens that afternoon (TC-27-1)", () => {
    expect(openStatus(OPENING, at("2026-10-23T11:00:00"))).toEqual({
      open: false,
      opens: { date: "2026-10-23", minute: 840 },
    });
  });

  it("is open from the opening minute up to the closing one", () => {
    expect(openStatus(OPENING, at("2026-10-18T08:59:00"))).toEqual({
      open: false,
      opens: { date: "2026-10-18", minute: 540 },
    });
    expect(openStatus(OPENING, at("2026-10-18T09:00:00"))).toEqual({ open: true });
    expect(openStatus(OPENING, at("2026-10-18T20:59:00"))).toEqual({ open: true });
    expect(openStatus(OPENING, at("2026-10-18T21:00:00"))).toEqual({
      open: false,
      opens: { date: "2026-10-19", minute: 540 },
    });
  });

  it("reads Ramadan's hours on its dates (TC-27-2)", () => {
    // Sunday 7 February 2027 keeps the usual week; Monday 8 February, Ramadan's first day, breaks at 15:00
    expect(openStatus(OPENING, at("2027-02-07T20:00:00"))).toEqual({ open: true });
    expect(openStatus(OPENING, at("2027-02-08T20:00:00"))).toEqual({
      open: false,
      opens: { date: "2027-02-08", minute: 1230 },
    });
  });

  it("follows a Ramadan Saturday's two periods (TC-27-5)", () => {
    expect(openStatus(OPENING, at("2027-02-13T14:30:00"))).toEqual({ open: true });
    expect(openStatus(OPENING, at("2027-02-13T17:00:00"))).toEqual({
      open: false,
      opens: { date: "2027-02-13", minute: 1230 },
    });
    expect(openStatus(OPENING, at("2027-02-13T21:00:00"))).toEqual({ open: true });
  });

  it("keeps an overnight period open past midnight, until its close (TC-27-3)", () => {
    const late: OpeningHours = { ...OPENING, hours: week([period("18:00", "02:00", true)], "closed") };
    expect(openStatus(late, at("2026-10-22T23:00:00"))).toEqual({ open: true });
    expect(openStatus(late, at("2026-10-23T01:30:00"))).toEqual({ open: true });
    // Friday is closed, so the next opening is Saturday's
    expect(openStatus(late, at("2026-10-23T02:00:00"))).toEqual({
      open: false,
      opens: { date: "2026-10-24", minute: 1080 },
    });
  });

  it("is closed on a closure, and opens on the next open day (TC-27-3)", () => {
    expect(openStatus(OPENING, at("2026-12-25T15:00:00"))).toEqual({
      open: false,
      opens: { date: "2026-12-26", minute: 540 },
    });
  });

  it("keeps the night before's overnight period open on a closure's first hours", () => {
    const late: OpeningHours = { ...OPENING, hours: week([period("18:00", "02:00", true)]) };
    expect(openStatus(late, at("2026-12-25T01:00:00"))).toEqual({ open: true });
    expect(openStatus(late, at("2026-12-25T18:30:00"))).toEqual({
      open: false,
      opens: { date: "2026-12-26", minute: 1080 },
    });
  });

  it("looks 14 days ahead for the next opening, and no further", () => {
    const shut = (days: number) =>
      Array.from({ length: days }, (_, index) => ({
        date: new Date(Date.UTC(2026, 9, 19 + index)).toISOString().slice(0, 10),
      }));
    // Sunday 18 October after closing: the days from the 19th are closures
    expect(openStatus({ ...OPENING, closures: shut(13) }, at("2026-10-18T22:00:00"))).toEqual({
      open: false,
      opens: { date: "2026-11-01", minute: 540 },
    });
    expect(openStatus({ ...OPENING, closures: shut(14) }, at("2026-10-18T22:00:00"))).toEqual({
      open: false,
      opens: null,
    });
  });

  it("never opens on a week that is all closed", () => {
    expect(openStatus({ ...OPENING, hours: week("closed") }, at("2026-10-18T12:00:00"))).toEqual({
      open: false,
      opens: null,
    });
  });
});
