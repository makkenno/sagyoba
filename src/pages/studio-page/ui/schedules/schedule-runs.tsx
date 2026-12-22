import { Button, Text } from "@mantine/core";
import type { ScheduleRun } from "#shared/schedules.ts";
import { t } from "../../../../shared/lib/i18n";
import type { LinkedFile } from "../../model/comments/linked-files";
import { CommentFilesContext } from "../comments/comment-files-context";
import { CommentText } from "../comments/comment-text";
import { toOutcomeLabel, toRunTimeLabel } from "./schedule-labels";

type ScheduleRunsProps = {
  /** 今あるファイル。消したものは、名前だけを出す。 */
  readonly files: readonly LinkedFile[];
  readonly onOpenFile: (name: string) => boolean;
  readonly runs: readonly ScheduleRun[];
};

/** いつ動いて、どうなったか。新しい順。 */
export function ScheduleRuns({ files, onOpenFile, runs }: ScheduleRunsProps) {
  if (runs.length === 0) {
    return (
      <Text c="dimmed" size="sm">
        {t("実行結果はまだありません。")}
      </Text>
    );
  }
  return (
    <CommentFilesContext value={{ files, openFile: onOpenFile }}>
      <ul className="schedule-list">
        {runs.map((run) => (
          <li key={run.id} className="schedule-run">
            <div className="schedule-run-heading">
              <span className="schedule-outcome" data-outcome={run.outcome.kind}>
                {toOutcomeLabel(run)}
              </span>
              <strong>{run.title}</strong>
              <time dateTime={run.startedAt}>{toRunTimeLabel(run)}</time>
            </div>
            <RunResult files={files} run={run} onOpenFile={onOpenFile} />
          </li>
        ))}
      </ul>
    </CommentFilesContext>
  );
}

function RunResult({
  files,
  onOpenFile,
  run: { outcome },
}: Omit<ScheduleRunsProps, "runs"> & { readonly run: ScheduleRun }) {
  if (outcome.kind === "running") return false;
  if (outcome.kind === "interrupted") {
    return <Text size="sm">{t("実行が終わる前に、Sagyoba が終了しました。")}</Text>;
  }
  return (
    <>
      {outcome.kind === "failed" && <Text size="sm">{outcome.reason}</Text>}
      {outcome.files.length > 0 && (
        <div className="schedule-buttons">
          <Text size="xs">{t("作成・変更されたファイル")}</Text>
          {outcome.files.map((name) => (
            <Button
              key={name}
              disabled={!files.some((file) => file.name === name)}
              size="compact-xs"
              variant="light"
              onClick={() => {
                onOpenFile(name);
              }}
            >
              {name}
            </Button>
          ))}
        </div>
      )}
      {outcome.kind === "finished" && outcome.text !== undefined && (
        <details>
          <summary>{t("AI の報告を読む")}</summary>
          <CommentText aiNames={[]} text={outcome.text} />
        </details>
      )}
    </>
  );
}
