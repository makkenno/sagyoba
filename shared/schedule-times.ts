import { LocalDaySchema, WeekdaySchema } from "./schedules.ts";
import type { LocalDay, ScheduleDraft } from "./schedules.ts";

type ScheduleTimes = Pick<ScheduleDraft, "days" | "lastDay" | "time">;

/** 前後1週間を見れば、どの曜日の予定も1回は見つかる。 */
const nearbyDays = [0, 1, 2, 3, 4, 5, 6, 7] as const;

export const toLocalDay = (date: Date): LocalDay =>
  LocalDaySchema.parse(
    [
      String(date.getFullYear()).padStart(4, "0"),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-"),
  );

/** now から offset 日だけ前（-1）か後（1）の日の、予定の時刻。動かさない日なら undefined。 */
const toDue = (
  { days, lastDay, time }: ScheduleTimes,
  now: Date,
  offset: (typeof nearbyDays)[number],
  direction: -1 | 1,
): Date | undefined => {
  const [hours, minutes] = time.split(":").map(Number);
  const due = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + direction * offset,
    hours ?? 0,
    minutes ?? 0,
  );
  const isInPeriod = lastDay === undefined || toLocalDay(due) <= lastDay;
  return isInPeriod && days.includes(WeekdaySchema.parse(due.getDay())) ? due : undefined;
};

/** 今までに来た、いちばん新しい予定の時刻。何回分過ぎていても、1つだけになる。 */
export const toLatestDue = (times: ScheduleTimes, now: Date): Date | undefined =>
  nearbyDays
    .map((days) => toDue(times, now, days, -1))
    .find((due) => due !== undefined && due.getTime() <= now.getTime());

/** 次に来る予定の時刻。期間が終わっていれば undefined。 */
export const toNextDue = (times: ScheduleTimes, now: Date): Date | undefined =>
  nearbyDays
    .map((days) => toDue(times, now, days, 1))
    .find((due) => due !== undefined && due.getTime() > now.getTime());
