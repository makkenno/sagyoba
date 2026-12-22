import type { Schedule, ScheduleDraft } from "#shared/schedules.ts";
import type { WrittenAt } from "#shared/values.ts";

/** 押し間違いや誤った操作で、たくさん動かさないための上限。 */
const maxSchedules = 20;

const toTiming = ({ days, lastDay, state, time }: ScheduleDraft) =>
  JSON.stringify([days, lastDay, state, time]);

/**
 * 予定を足すか、書き換える。
 * 時刻などを変えたら、もう過ぎた時刻の分がすぐに動かないよう、今からの分だけを動かす。
 */
export const putSchedule = (
  schedules: readonly Schedule[],
  draft: ScheduleDraft,
  now: WrittenAt,
): readonly Schedule[] => {
  const current = schedules.find(({ id }) => id === draft.id);
  if (current === undefined) {
    return schedules.length < maxSchedules ? [...schedules, { ...draft, since: now }] : schedules;
  }
  const since = toTiming(current) === toTiming(draft) ? current.since : now;
  return schedules.map((schedule) => (schedule.id === draft.id ? { ...draft, since } : schedule));
};
