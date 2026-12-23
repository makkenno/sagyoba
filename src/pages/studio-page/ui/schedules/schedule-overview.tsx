import { Button, Text } from "@mantine/core";
import { Plus } from "lucide-react";
import { useEffect } from "react";
import type { Schedule, ScheduleBoard, ScheduleChange } from "#shared/schedules.ts";
import type { AiCalls, AiFolderChange } from "#shared/sync-protocol.ts";
import { t } from "../../../../shared/lib/i18n";
import { markRunsSeen, toEndedRuns } from "../../model/schedules/ended-runs";
import { DelayedSection, type DelayedSectionProps } from "./delayed-section";
import { RunFolder } from "./run-folder";
import { ScheduleList } from "./schedule-list";
import { ScheduleRuns } from "./schedule-runs";

export type SchedulesProps = DelayedSectionProps & {
  readonly board: ScheduleBoard;
  readonly calls: AiCalls;
  readonly onChange: (change: ScheduleChange) => void;
  readonly onChangeFolder: (change: AiFolderChange) => void;
  /** ファイルを画面の中で開く。開けなければ false を返す。 */
  readonly onOpenFile: (name: string) => boolean;
};

type ScheduleOverviewProps = SchedulesProps & {
  /** 予定の数が上限に達している。 */
  readonly isFull: boolean;
  readonly onAdd: () => void;
  readonly onDuplicate: (schedule: Schedule) => void;
  readonly onEdit: (schedule: Schedule) => void;
};

/** 予定の一覧と、動いた結果。出ているあいだに見えた結果は、見たことにする。 */
export function ScheduleOverview({
  board: { runs, schedules },
  calls,
  delayedComments,
  files,
  isFull,
  onAdd,
  onChange,
  onChangeDelayedComment,
  onChangeFolder,
  onDuplicate,
  onEdit,
  onOpenFile,
}: ScheduleOverviewProps) {
  useEffect(() => {
    markRunsSeen(toEndedRuns(runs));
  }, [runs]);

  return (
    <div className="schedules">
      <Text size="sm">
        {t(
          "決めた時刻に、AI に作業を頼めます。予定が実行されるのは、Sagyoba を開いているあいだだけです。閉じているあいだに時刻を過ぎた予定は、次に開いたときに1回だけ実行します。",
        )}
      </Text>
      <RunFolder calls={calls} onChangeFolder={onChangeFolder} />
      <ScheduleList
        isFull={isFull}
        runs={runs}
        schedules={schedules}
        onChange={onChange}
        onDuplicate={onDuplicate}
        onEdit={onEdit}
      />
      <Button
        className="schedule-add"
        disabled={isFull}
        leftSection={<Plus size={16} />}
        size="sm"
        onClick={onAdd}
      >
        {t("予定を作成")}
      </Button>
      <DelayedSection
        delayedComments={delayedComments}
        files={files}
        onChangeDelayedComment={onChangeDelayedComment}
      />
      <Text component="h3" fw={600} size="sm">
        {t("実行結果")}
      </Text>
      <ScheduleRuns files={files} runs={runs} onOpenFile={onOpenFile} />
    </div>
  );
}
