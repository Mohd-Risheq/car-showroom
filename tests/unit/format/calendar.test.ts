import { beforeEach, describe, expect, it, vi } from "vitest";
import { addDays, ammanClock, ammanDate, dayOfWeek } from "@/lib/format/calendar";

// BR-03: the calendar is Amman's, three hours ahead of UTC since Jordan kept summer time in 2022

describe("ammanDate", () => {
  it("turns the day at midnight in Amman, 21:00 UTC", () => {
    expect(ammanDate(new Date("2026-12-31T20:59:59.999Z"))).toBe("2026-12-31");
    expect(ammanDate(new Date("2026-12-31T21:00:00Z"))).toBe("2027-01-01");
  });

  it("writes the date with Western digits and padded fields", () => {
    expect(ammanDate(new Date("2027-03-04T09:00:00Z"))).toBe("2027-03-04");
  });

  it("refuses an invalid date", () => {
    expect(() => ammanDate(new Date(Number.NaN))).toThrow(RangeError);
  });
});

describe("ammanClock", () => {
  it("reads the date and the minute of the day on Amman's clock", () => {
    expect(ammanClock(new Date("2026-10-18T09:00:00Z"))).toEqual({ date: "2026-10-18", minute: 720 });
    expect(ammanClock(new Date("2026-10-18T14:59:00Z"))).toEqual({ date: "2026-10-18", minute: 1079 });
  });

  it("starts the day at minute 0, at midnight in Amman", () => {
    expect(ammanClock(new Date("2026-12-31T20:59:00Z"))).toEqual({ date: "2026-12-31", minute: 1439 });
    expect(ammanClock(new Date("2026-12-31T21:00:00Z"))).toEqual({ date: "2027-01-01", minute: 0 });
  });

  it("refuses an invalid instant", () => {
    expect(() => ammanClock(new Date(Number.NaN))).toThrow(RangeError);
  });
});

describe("addDays", () => {
  it("steps over the ends of months and years, and a leap day", () => {
    expect(addDays("2026-10-18", 14)).toBe("2026-11-01");
    expect(addDays("2026-12-25", 7)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
  });

  it("steps back for a negative count, and stays for none", () => {
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2026-10-18", 0)).toBe("2026-10-18");
  });

  it.each(["2026-02-30", "18/10/2026", "2026-10-18T00:00:00Z", ""])("refuses %j as a calendar date", (value) => {
    expect(() => addDays(value, 1)).toThrow(RangeError);
    expect(() => dayOfWeek(value)).toThrow(RangeError);
  });
});

describe("dayOfWeek", () => {
  it("counts from Sunday, 0, to Saturday, 6", () => {
    expect(dayOfWeek("2026-10-18")).toBe(0);
    expect(dayOfWeek("2026-10-23")).toBe(5);
    expect(dayOfWeek("2026-10-24")).toBe(6);
  });
});

// The runtime's own zone never shows: Los Angeles is behind UTC and Tokyo ahead, neither at +3
describe.each(["America/Los_Angeles", "Asia/Tokyo"])("in %s", (zone) => {
  let calendar: typeof import("@/lib/format/calendar");

  beforeEach(async () => {
    vi.stubEnv("TZ", zone);
    vi.resetModules();
    calendar = await import("@/lib/format/calendar");
  });

  it("reads Amman's clock and steps over calendar dates as written", () => {
    expect(calendar.ammanClock(new Date("2026-10-17T22:30:00Z"))).toEqual({ date: "2026-10-18", minute: 90 });
    expect(calendar.addDays("2026-10-18", 1)).toBe("2026-10-19");
    expect(calendar.dayOfWeek("2026-10-18")).toBe(0);
  });
});
