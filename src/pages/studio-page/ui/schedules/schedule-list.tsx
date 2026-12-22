import { Button, Switch } from "@mantine/core";
import { useState } from "react";
import type { Schedule, ScheduleChange, ScheduleRun } from "#shared/schedules.ts";
import { t } from "../../../../shared/lib/i18n";
import { ConfirmButton } from "../confirm-button";
import { toNextLabel, toScheduleLabel } from "./schedule-labels";

type ScheduleListProps = {
  readonly onChange: (change: ScheduleChange) => void;
  readonly onEdit: (schedule: Schedule) => void;
  readonly runs: readonly ScheduleRun[];
  readonly schedules: readonly Schedule[];
};

export function ScheduleList({ onChange, onEdit, runs, schedules }: ScheduleListProps) {
  return (
    <ul className="schedule-list">
      {schedules.map((schedule) => (
        <ScheduleItem
          key={schedule.id}
          runs={runs.filter((run) => run.schedule === schedule.id)}
          schedule={schedule}
          onChange={onChange}
          onEdit={onEdit}
        />
      ))}
    </ul>
  );
}

function ScheduleItem({
  onChange,
  onEdit,
  runs,
  schedule,
}: Omit<ScheduleListProps, "schedules"> & { readonly schedule: Schedule }) {
  const { id, state, title } = schedule;
  const isRunning = runs.some(({ outcome }) => outcome.kind === "running");
  // 動き始めて記録が増えるまで、続けて押せないようにする。
  const [lastRunWhenStarted, setLastRunWhenStarted] = useState<string>();
  const lastRun = runs[0]?.id ?? "";
  return (
    <li className="schedule">
      <div className="schedule-text">
        <strong>{title}</strong>
        <span>{toScheduleLabel(schedule)}</span>
        <span>{isRunning ? t("実行中") : toNextLabel(schedule)}</span>
      </div>
      <Switch
        aria-label={t("「{0}」を動かす", title)}
        checked={state === "on"}
        onChange={({ currentTarget: { checked } }) => {
          onChange({
            action: "save",
            schedule: Object.assign({}, schedule, { state: checked ? "on" : "off" } as const),
          });
        }}
      />
      <div className="schedule-buttons">
        {isRunning ? (
          <ConfirmButton
            accessibleLabel={t("「{0}」の実行を止める", title)}
            label={t("止める")}
            question={t("途中の作業が止まります。止めますか？")}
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
        )}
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
