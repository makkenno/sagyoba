import { toLocalDay } from "#shared/schedule-times.ts";
import type { Schedule, ScheduleRun } from "#shared/schedules.ts";
import type { FolderPath } from "#shared/values.ts";
import type { FilePath, Instant } from "../../../shared/values.ts";
import { AiPromptSchema } from "../../ai-calls/public.ts";
import type { AiPrompt } from "../../ai-calls/public.ts";

interface SchedulePromptOptions {
  /** 図のフォルダ。 */
  readonly directory: FolderPath;
  /** AI が読む説明の場所。 */
  readonly guide: FilePath;
  readonly now: Instant;
  readonly schedule: Schedule;
  readonly trigger: ScheduleRun["trigger"];
}

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const toNowText = (now: Instant) => {
  const date = new Date(now);
  const time = [date.getHours(), date.getMinutes()]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  return `${toLocalDay(date)} (${weekdays[date.getDay()] ?? ""}) ${time}`;
};

/** 予定の時刻に、AI へ渡す文。 */
export const toSchedulePrompt = ({
  directory,
  guide,
  now,
  schedule,
  trigger,
}: SchedulePromptOptions): AiPrompt => {
  const late =
    trigger === "late"
      ? ` This run is late: it was due at ${schedule.time}, but Sagyoba was not running then or was busy.`
      : "";
  return AiPromptSchema.parse(`A person set a schedule in Sagyoba to ask you for the request below. It is now ${toNowText(now)}, local time.${late}
Nobody is watching this run, so do not ask questions. Decide yourself, and say what you assumed at the end.

The person's diagrams and notes are in ${directory}. Read ${guide} first: it says how to write notes, kanban boards, diagrams, and HTML pages there. When the request asks you to make a file and does not say where, put it directly in that folder.

<request>
${schedule.prompt}
</request>

Do not run the wait command, and do not answer comments unless the request asks you to.
End with a message of a few short sentences that says what you made or found. Sagyoba shows it to the person as the result. Write it in the language of the request.
`);
};
