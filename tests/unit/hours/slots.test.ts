import { describe, expect, it } from "vitest";
import type { OpeningHours } from "@/lib/hours/schedule";
import { viewingDays } from "@/lib/hours/slots";
import type { WeeklyHours } from "@/lib/validation/settings";

// FR-25.4's viewing slots on BR-32's hours, on Amman's clock. The week is the seed's: Saturday to
// Thursday 09:00 to 21:00, and Friday 14:00 to 21:00. Sunday 18 October 2026 at noon is SRS §16.1's
// test clock.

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

const OPENING: OpeningHours = {
  hours: week([period("09:00", "21:00")], [period("14:00", "21:00")]),
  ramadan: {
    start: "2027-02-08",
    end: "2027-03-09",
    hours: week([period("10:00", "15:00"), period("20:30", "23:30")], "closed"),
  },
  closures: [{ date: "2026-12-25" }, { date: "2027-01-01" }],
};

/** A moment given as Amman's wall clock */
const at = (time: string) => new Date(`${time}+03:00`);

/** Hours from minutes: each slot's start as "date HH:MM" */
const starts = (days: ReturnType<typeof viewingDays>) =>
  days.map(({ date, slots }) => ({
    date,
    slots: slots.map(
      (slot) =>
        `${slot.date} ${String(Math.floor(slot.minute / 60)).padStart(2, "0")}:${String(slot.minute % 60).padStart(2, "0")}`,
    ),
  }));

describe("viewingDays", () => {
  it("offers the next 7 open days, today first, each with its 1-hour slots", () => {
    const days = viewingDays(OPENING, at("2026-10-18T12:00:00"));
    expect(days.map(({ date }) => date)).toEqual([
      "2026-10-18",
      "2026-10-19",
      "2026-10-20",
      "2026-10-21",
      "2026-10-22",
      "2026-10-23",
      "2026-10-24",
    ]);
    // Today's start an hour from now, each slot ending by 21:00
    expect(starts(days)[0]?.slots).toEqual([
      "2026-10-18 13:00",
      "2026-10-18 14:00",
      "2026-10-18 15:00",
      "2026-10-18 16:00",
      "2026-10-18 17:00",
      "2026-10-18 18:00",
      "2026-10-18 19:00",
      "2026-10-18 20:00",
    ]);
    expect(starts(days)[5]?.slots).toEqual([
      "2026-10-23 14:00",
      "2026-10-23 15:00",
      "2026-10-23 16:00",
      "2026-10-23 17:00",
      "2026-10-23 18:00",
      "2026-10-23 19:00",
      "2026-10-23 20:00",
    ]);
    expect(days[1]?.slots).toHaveLength(12);
  });

  it("starts today's slots an hour from now at the soonest", () => {
    expect(starts(viewingDays(OPENING, at("2026-10-18T12:01:00")))[0]?.slots[0]).toBe("2026-10-18 14:00");
  });

  it("starts with tomorrow once today has no slot left", () => {
    const days = viewingDays(OPENING, at("2026-10-18T19:30:00"));
    expect(days[0]?.date).toBe("2026-10-19");
    expect(days.at(-1)?.date).toBe("2026-10-25");
  });

  it("keeps each slot inside one period of a Ramadan day (TC-27-5)", () => {
    const [saturday] = starts(viewingDays(OPENING, at("2027-02-12T12:00:00")));
    expect(saturday).toEqual({
      date: "2027-02-13",
      slots: [
        "2027-02-13 10:00",
        "2027-02-13 11:00",
        "2027-02-13 12:00",
        "2027-02-13 13:00",
        "2027-02-13 14:00",
        "2027-02-13 20:30",
        "2027-02-13 21:30",
        "2027-02-13 22:30",
      ],
    });
  });

  it("skips the closures", () => {
    const days = viewingDays(OPENING, at("2026-12-24T22:00:00"));
    expect(days.map(({ date }) => date)).toEqual([
      "2026-12-26",
      "2026-12-27",
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-02",
    ]);
  });

  it("leaves out a remainder shorter than a slot", () => {
    const longDay: OpeningHours = { ...OPENING, hours: week([period("09:00", "21:30")]) };
    expect(starts(viewingDays(longDay, at("2026-10-18T06:00:00")))[0]?.slots.at(-1)).toBe("2026-10-18 20:00");
  });

  it("keeps an overnight period's slots with the day that opens it, on their own dates", () => {
    const late: OpeningHours = { ...OPENING, hours: week([period("18:00", "02:00", true)], "closed") };
    const [thursday] = starts(viewingDays(late, at("2026-10-22T12:00:00")));
    expect(thursday).toEqual({
      date: "2026-10-22",
      slots: [
        "2026-10-22 18:00",
        "2026-10-22 19:00",
        "2026-10-22 20:00",
        "2026-10-22 21:00",
        "2026-10-22 22:00",
        "2026-10-22 23:00",
        "2026-10-23 00:00",
        "2026-10-23 01:00",
      ],
    });
  });

  it("offers the open days within 14 days when there are fewer than 7", () => {
    const fridays: OpeningHours = { ...OPENING, hours: week("closed", [period("14:00", "21:00")]) };
    expect(viewingDays(fridays, at("2026-10-18T12:00:00")).map(({ date }) => date)).toEqual([
      "2026-10-23",
      "2026-10-30",
    ]);
  });

  it("looks as far as the 14th day ahead, as BR-32's next opening does", () => {
    const fridays: OpeningHours = { ...OPENING, hours: week("closed", [period("14:00", "21:00")]) };
    // A Friday evening past its last slot: the next Fridays are 7 and 14 days ahead
    expect(viewingDays(fridays, at("2026-10-23T20:30:00")).map(({ date }) => date)).toEqual([
      "2026-10-30",
      "2026-11-06",
    ]);
  });

  it("offers none on a week that is all closed", () => {
    expect(viewingDays({ ...OPENING, hours: week("closed") }, at("2026-10-18T12:00:00"))).toEqual([]);
  });
});
