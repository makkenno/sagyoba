import type { RunOutcome, Schedule, ScheduleRun } from "#shared/schedules.ts";
import { RunFailureSchema, ScheduleRunIdSchema } from "#shared/schedules.ts";
import { CommentTextSchema } from "#shared/values.ts";
import type { FolderPath } from "#shared/values.ts";
import type { Clock } from "../../../shared/clock.ts";
import type { Language } from "../../../shared/language.ts";
import { MillisecondsSchema, toWrittenAt } from "../../../shared/values.ts";
import type { FilePath } from "../../../shared/values.ts";
import type { AiFolders, AiRun, AiRunner } from "../../ai-calls/public.ts";
import type { Files, PageWrite } from "../../files/public.ts";
import { toChangedFiles } from "../domain/changed-files.ts";
import { toMissingAi, toNotAllowed, toTimedOut } from "../domain/run-failures.ts";
import type { ScheduleRepository } from "./ports.ts";
import { toSchedulePrompt } from "./schedule-prompt.ts";

/** 止まった AI が、次の予定をいつまでも待たせないようにする。文は domain/run-failures.ts にある。 */
const timeLimit = MillisecondsSchema.parse(60 * 60_000);

const maxTextLength = 2000;

export interface RunScheduleOptions {
  readonly clock: Clock;
  /** 図のフォルダ。 */
  readonly directory: FolderPath;
  readonly files: Pick<Files, "list" | "watchWrites">;
  readonly folders: Pick<AiFolders, "readAllowed" | "readChosen">;
  /** AI が読む説明の場所。 */
  readonly guide: FilePath;
  readonly language: Language;
  readonly repository: ScheduleRepository;
  readonly runner: Pick<AiRunner, "kinds" | "run">;
}

interface ScheduleTask {
  /** AI を動かすフォルダ。 */
  readonly folder: FolderPath;
  readonly schedule: Schedule;
  readonly signal: AbortSignal;
  readonly trigger: ScheduleRun["trigger"];
}

type Ended = Extract<RunOutcome, { readonly endedAt: unknown }>;

type EndedFields = Pick<Ended, "endedAt" | "files">;

const toOutcome = (run: AiRun, ended: EndedFields): Ended =>
  run.kind === "finished"
    ? {
        ...ended,
        kind: "finished",
        text: CommentTextSchema.safeParse(run.text?.slice(0, maxTextLength)).data,
      }
    : { ...ended, kind: "failed", reason: RunFailureSchema.parse(run.failure) };

/** 動かせる状態かを確かめる。だめなら、その理由。 */
const findObstacle = async (
  { folders, language, runner }: RunScheduleOptions,
  { folder, schedule }: ScheduleTask,
) => {
  const allowed = await folders.readAllowed();
  if (!allowed.includes(folder)) {
    return toNotAllowed(language, folder);
  }
  return runner.kinds.includes(schedule.kind) ? undefined : toMissingAi(language, schedule.kind);
};

/** AI を動かし、終わり方を返す。 */
const runAi = async (options: RunScheduleOptions, task: ScheduleTask): Promise<Ended> => {
  const { clock, files, language, runner } = options;
  const { folder, schedule, signal, trigger } = task;
  const pageWrites: PageWrite[] = [];
  const stopWatching = files.watchWrites((write) => {
    pageWrites.push(write);
  });
  const timeout = new AbortController();
  const stopTimer = clock.repeat(timeLimit, () => {
    timeout.abort();
  });
  try {
    const before = await files.list();
    const run = await runner.run(schedule.kind, {
      folder,
      onActivity: () => {
        // 途中経過は出さない。
      },
      prompt: toSchedulePrompt({ ...options, now: clock.now(), schedule, trigger }),
      session: undefined,
      settings: schedule.settings,
      signal: AbortSignal.any([signal, timeout.signal]),
    });
    const ended = {
      endedAt: toWrittenAt(clock.now()),
      files: toChangedFiles(before, await files.list(), pageWrites),
    };
    if (signal.aborted) {
      return { ...ended, kind: "stopped" };
    }
    return timeout.signal.aborted
      ? { ...ended, kind: "failed", reason: toTimedOut(language) }
      : toOutcome(run, ended);
  } finally {
    stopWatching();
    stopTimer();
  }
};

/** 予定を1回動かし、始まりと終わりを記録する。動かせなかったときも、理由を記録に残す。 */
export const runSchedule = async (
  options: RunScheduleOptions,
  task: ScheduleTask,
): Promise<void> => {
  const { clock, repository } = options;
  const { schedule, trigger } = task;
  const startedAt = clock.now();
  const run = {
    id: ScheduleRunIdSchema.parse(`${schedule.id.slice(0, 40)}-${String(startedAt)}`),
    schedule: schedule.id,
    startedAt: toWrittenAt(startedAt),
    title: schedule.title,
    trigger,
  };
  const end = async (outcome: RunOutcome) => {
    await repository.saveRun({ ...run, outcome });
  };
  const toFailed = (reason: ReturnType<typeof toTimedOut>): Ended => ({
    endedAt: toWrittenAt(clock.now()),
    files: [],
    kind: "failed",
    reason,
  });
  const obstacle = await findObstacle(options, task);
  if (obstacle !== undefined) {
    await end(toFailed(obstacle));
    return;
  }
  await end({ kind: "running" });
  try {
    await end(await runAi(options, task));
  } catch (error) {
    // 「実行中」のまま残さない。
    await end(toFailed(RunFailureSchema.parse(String(error))));
    throw error;
  }
};
