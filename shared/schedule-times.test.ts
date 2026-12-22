import { describe, expect, it } from "vite-plus/test";
import { toLatestDue, toNextDue } from "./schedule-times.ts";
import { LocalDaySchema, TimeOfDaySchema, WeekdaySchema } from "./schedules.ts";

const toTimes = (days: readonly number[], lastDay?: string) => ({
  days: days.map((day) => WeekdaySchema.parse(day)),
  lastDay: lastDay === undefined ? undefined : LocalDaySchema.parse(lastDay),
  time: TimeOfDaySchema.parse("09:00"),
});
const everyDay = [0, 1, 2, 3, 4, 5, 6];
// 2026-12-22 は火曜日。
const at = (day: number, hours: number, minutes = 0) => new Date(2026, 11, day, hours, minutes);

describe("times of a schedule", () => {
  it("finds the time today, once it has come", () => {
    expect(toLatestDue(toTimes(everyDay), at(22, 9))).toStrictEqual(at(22, 9));
    expect(toNextDue(toTimes(everyDay), at(22, 9))).toStrictEqual(at(23, 9));
    expect(toLatestDue(toTimes(everyDay), at(22, 8, 59))).toStrictEqual(at(21, 9));
    expect(toNextDue(toTimes(everyDay), at(22, 8, 59))).toStrictEqual(at(22, 9));
  });

  it("finds the same weekday of the last or next week", () => {
    expect(toLatestDue(toTimes([2]), at(22, 8))).toStrictEqual(at(15, 9));
    expect(toNextDue(toTimes([2]), at(22, 10))).toStrictEqual(at(29, 9));
    expect(toNextDue(toTimes([1, 2, 3, 4, 5]), at(25, 10))).toStrictEqual(at(28, 9));
  });

  it("stops after the last day, and includes that day", () => {
    const times = toTimes(everyDay, "2026-12-22");
    expect(toNextDue(times, at(22, 8))).toStrictEqual(at(22, 9));
    expect(toNextDue(times, at(22, 10))).toBeUndefined();
    expect(toLatestDue(times, at(24, 10))).toStrictEqual(at(22, 9));
  });
});
