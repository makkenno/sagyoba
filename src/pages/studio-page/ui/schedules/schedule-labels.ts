import { aiLabels } from "#shared/ai-settings.ts";
import { toNextDue } from "#shared/schedule-times.ts";
import {
  WeekdaySchema,
  type RunOutcome,
  type Schedule,
  type ScheduleRun,
  type Weekday,
} from "#shared/schedules.ts";
import { t } from "../../../../shared/lib/i18n";
import { toUpcomingLabel, toUpdatedAtLabel } from "../../model/updated-at-label";

/** 月曜から並べる。 */
export const weekdayChoices: readonly { readonly day: Weekday; readonly label: string }[] = [
  { day: WeekdaySchema.parse(1), label: t("月") },
  { day: WeekdaySchema.parse(2), label: t("火") },
  { day: WeekdaySchema.parse(3), label: t("水") },
  { day: WeekdaySchema.parse(4), label: t("木") },
  { day: WeekdaySchema.parse(5), label: t("金") },
  { day: WeekdaySchema.parse(6), label: t("土") },
  { day: WeekdaySchema.parse(0), label: t("日") },
];

export const everyDay = weekdayChoices.map(({ day }) => day);
export const workdays = everyDay.slice(0, 5);

export type Repeat = "chosen" | "daily" | "workdays";

export function toRepeat(days: readonly Weekday[]): Repeat {
  if (days.length === everyDay.length) return "daily";
  const isWorkdays = days.length === workdays.length && workdays.every((day) => days.includes(day));
  return isWorkdays ? "workdays" : "chosen";
}

/** 「平日 9:00・Claude・opus」のような、予定の中身。 */
export function toScheduleLabel({
  days,
  kind,
  lastDay,
  settings,
  time,
}: Pick<Schedule, "days" | "kind" | "lastDay" | "settings" | "time">): string {
  return [
    `${toDaysLabel(days)} ${time}`,
    lastDay === undefined ? undefined : t("{0} まで", lastDay),
    [aiLabels[kind], settings.model, settings.effort].filter(Boolean).join(" "),
  ]
    .filter((part) => part !== undefined)
    .join("・");
}

function toDaysLabel(days: readonly Weekday[]): string {
  const repeat = toRepeat(days);
  if (repeat === "daily") return t("毎日");
  if (repeat === "workdays") return t("平日");
  return weekdayChoices
    .filter(({ day }) => days.includes(day))
    .map(({ label }) => label)
    .join(t("、"));
}

/** 次にいつ動くか。 */
export function toNextLabel(schedule: Schedule, now = new Date()): string {
  if (schedule.state === "off") return t("止めています");
  const next = toNextDue(schedule, now);
  return next === undefined
    ? t("期間が終わりました")
    : t("次は {0}", toUpcomingLabel(next.toISOString(), now));
}

const outcomeLabels: Readonly<Record<RunOutcome["kind"], string>> = {
  failed: t("失敗"),
  finished: t("完了"),
  interrupted: t("途中で終了"),
  running: t("実行中"),
  stopped: t("中止"),
};

export const toOutcomeLabel = ({ outcome }: ScheduleRun): string => outcomeLabels[outcome.kind];

/** 「12/22 9:00・3分・遅れて実行」のような、いつ動いたか。 */
export function toRunTimeLabel({ outcome, startedAt, trigger }: ScheduleRun): string {
  const triggerLabel = {
    late: t("遅れて実行"),
    manual: t("手動で実行"),
    "on-time": undefined,
  }[trigger];
  const duration = "endedAt" in outcome ? toDurationLabel(startedAt, outcome.endedAt) : undefined;
  return [toUpdatedAtLabel(startedAt), duration, triggerLabel]
    .filter((part) => part !== undefined)
    .join("・");
}

function toDurationLabel(startedAt: string, endedAt: string): string {
  const seconds = Math.max(0, Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 1000));
  return seconds < 60 ? t("{0}秒", seconds) : t("{0}分", Math.round(seconds / 60));
}
