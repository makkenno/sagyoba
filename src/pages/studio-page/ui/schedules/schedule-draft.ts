import { aiKinds, type AiKind } from "#shared/ai-settings.ts";
import {
  ScheduleDraftSchema,
  type Schedule,
  type ScheduleDraft,
  type Weekday,
} from "#shared/schedules.ts";
import type { AiCalls } from "#shared/sync-protocol.ts";
import { t } from "../../../../shared/lib/i18n";
import { readAiSettings } from "../../model/ai-settings";
import {
  toAiSettings,
  toAiSettingsDraft,
  type AiSettingsDraft,
} from "../../model/ai-settings-draft";
import { everyDay, workdays } from "./schedule-labels";

/** 入力している途中の予定。 */
export type ScheduleInput = {
  readonly ai: AiSettingsDraft;
  readonly days: readonly Weekday[];
  readonly id: string;
  readonly kind: AiKind;
  readonly lastDay: string;
  readonly prompt: string;
  readonly state: Schedule["state"];
  readonly time: string;
  readonly title: string;
};

type ScheduleTemplate = Pick<ScheduleInput, "days" | "prompt" | "time" | "title">;

/** よく使う頼み方。入れた後に、書き換えて使う。 */
export const scheduleTemplates: readonly ScheduleTemplate[] = [
  {
    days: everyDay,
    prompt: t(
      "昨日の振り返りノートと、このプロジェクトの最近の Git の履歴を読んで、今日やることのカンバンを「今日のカンバン.md」に作ってください。前のカンバンがあれば、終わっていないカードを「未着手」に残してください。",
    ),
    time: "09:00",
    title: t("朝のカンバン"),
  },
  {
    days: everyDay,
    prompt: t(
      "「今日のカンバン.md」と今日の Git の履歴を読んで、今日の振り返りを「振り返り 日付.md」に書いてください。できたこと、残ったこと、明日最初にやることを短くまとめてください。",
    ),
    time: "18:00",
    title: t("夕方の振り返り"),
  },
  {
    days: workdays.slice(-1),
    prompt: t(
      "この1週間の振り返りノートと Git の履歴を読んで、「週のまとめ 日付.md」に要約してください。進んだこと、止まっていること、来週に回すことに分けてください。",
    ),
    time: "16:00",
    title: t("週のまとめ"),
  },
];

export function toNewInput({ kinds }: Pick<AiCalls, "kinds">): ScheduleInput {
  const kind = kinds[0] ?? aiKinds[0];
  return {
    ai: toAiSettingsDraft(readAiSettings(kind)),
    days: everyDay,
    id: crypto.randomUUID(),
    kind,
    lastDay: "",
    prompt: "",
    state: "on",
    time: "09:00",
    title: "",
  };
}

export function toInput(schedule: Schedule): ScheduleInput {
  const { days, id, kind, lastDay, prompt, settings, state, time, title } = schedule;
  return {
    ai: toAiSettingsDraft(settings),
    days,
    id,
    kind,
    lastDay: lastDay ?? "",
    prompt,
    state,
    time,
    title,
  };
}

/** 複製の元と見分けられる名前にした、別の予定。名前は、入力できる長さに収める。 */
export function toCopiedInput(schedule: Schedule): ScheduleInput {
  const title = t("{0} のコピー", schedule.title.slice(0, 70));
  return Object.assign({}, toInput(schedule), { id: crypto.randomUUID(), title });
}

/** 保存できる形にする。足りないものや、使えないものがあれば undefined。 */
export function toScheduleDraft(
  { ai, lastDay, ...input }: ScheduleInput,
  models: AiCalls["models"],
): ScheduleDraft | undefined {
  return ScheduleDraftSchema.safeParse({
    ...input,
    lastDay: lastDay === "" ? undefined : lastDay,
    settings: toAiSettings(ai, models[input.kind]),
  }).data;
}
