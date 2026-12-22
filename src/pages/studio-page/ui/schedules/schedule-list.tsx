import { Button, Switch } from "@mantine/core";
import { useState } from "react";
import type { Schedule, ScheduleChange, ScheduleRun } from "#shared/schedules.ts";
import { t } from "../../../../shared/lib/i18n";
import { ConfirmButton } from "../confirm-button";
import { toNextLabel, toScheduleLabel } from "./schedule-labels";
import { ScheduleLimit } from "./schedule-limit";

type ScheduleListProps = {
  /** 上限に達していて、複製できない。 */
  readonly isFull: boolean;
  readonly onChange: (change: ScheduleChange) => void;
  readonly onDuplicate: (schedule: Schedule) => void;
  readonly onEdit: (schedule: Schedule) => void;
  readonly runs: readonly ScheduleRun[];
  readonly schedules: readonly Schedule[];
};

export function ScheduleList({
  isFull,
  onChange,
  onDuplicate,
  onEdit,
  runs,
  schedules,
}: ScheduleListProps) {
  return (
    <>
      {isFull && <ScheduleLimit />}
      <ul className="schedule-list">
        {schedules.map((schedule) => (
          <ScheduleItem
            key={schedule.id}
            isFull={isFull}
            runs={runs.filter((run) => run.schedule === schedule.id)}
            schedule={schedule}
            onChange={onChange}
            onDuplicate={onDuplicate}
            onEdit={onEdit}
          />
        ))}
      </ul>
    </>
  );
}

function ScheduleItem({
  isFull,
  onChange,
  onDuplicate,
  onEdit,
  runs,
  schedule,
}: Omit<ScheduleListProps, "schedules"> & { readonly schedule: Schedule }) {
  const { id, state, title } = schedule;
  const isRunning = isRunningNow(runs);
  return (
    <li className="schedule">
      <div className="schedule-text">
        <strong>{title}</strong>
        <span>{toScheduleLabel(schedule)}</span>
        <span>{isRunning ? t("実行中") : toNextLabel(schedule)}</span>
      </div>
      <Switch
        aria-label={t("「{0}」を有効にする", title)}
        checked={state === "on"}
        onChange={({ currentTarget: { checked } }) => {
          onChange({
            action: "save",
            schedule: Object.assign({}, schedule, { state: checked ? "on" : "off" } as const),
          });
        }}
      />
      <div className="schedule-buttons">
        <RunButton runs={runs} schedule={schedule} onChange={onChange} />
        <Button
          aria-label={t("「{0}」を編集", title)}
          size="compact-xs"
          variant="default"
          onClick={() => {
            onEdit(schedule);
          }}
        >
          {t("編集")}
        </Button>
        <Button
          aria-label={t("「{0}」を複製", title)}
          disabled={isFull}
          size="compact-xs"
          variant="default"
          onClick={() => {
            onDuplicate(schedule);
          }}
        >
          {t("複製")}
        </Button>
        <ConfirmButton
          accessibleLabel={t("「{0}」を削除", title)}
          label={t("削除")}
          question={t("この予定を削除しますか？ これまでの実行結果は残ります。")}
          onConfirm={() => {
            onChange({ action: "delete", id });
          }}
        />
      </div>
    </li>
  );
}

const isRunningNow = (runs: readonly ScheduleRun[]): boolean =>
  runs.some(({ outcome }) => outcome.kind === "running");

/** 今すぐ実行する。実行中は、止めるボタンに替える。 */
function RunButton({
  onChange,
  runs,
  schedule: { id, title },
}: Pick<ScheduleListProps, "onChange" | "runs"> & { readonly schedule: Schedule }) {
  // 動き始めて記録が増えるまで、続けて押せないようにする。
  const [lastRunWhenStarted, setLastRunWhenStarted] = useState<string>();
  const lastRun = runs[0]?.id ?? "";
  return isRunningNow(runs) ? (
    <ConfirmButton
      accessibleLabel={t("「{0}」の実行を止める", title)}
      label={t("止める")}
      question={t("実行中の作業を中止しますか？")}
      onConfirm={() => {
        onChange({ action: "stop", id });
      }}
    />
  ) : (
    <Button
      aria-label={t("「{0}」を今すぐ実行", title)}
      loading={lastRunWhenStarted === lastRun}
      size="compact-xs"
      variant="default"
      onClick={() => {
        setLastRunWhenStarted(lastRun);
        onChange({ action: "run", id });
      }}
    >
      {t("今すぐ実行")}
    </Button>
  );
}
