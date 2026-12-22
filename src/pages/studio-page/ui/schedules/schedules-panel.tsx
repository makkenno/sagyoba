import { useState } from "react";
import { maxSchedules } from "#shared/schedules.ts";
import { toCopiedInput, toInput, toNewInput, type ScheduleInput } from "./schedule-draft";
import { ScheduleForm } from "./schedule-form";
import { ScheduleOverview, type SchedulesProps } from "./schedule-overview";

type Editing = { readonly input: ScheduleInput; readonly isNew: boolean };

/** 予定と結果の一覧。作るか直すあいだは、入力する欄に替える。 */
export function SchedulesPanel(props: SchedulesProps) {
  const {
    board: { schedules },
    calls,
    onChange,
  } = props;
  const [editing, setEditing] = useState<Editing>();

  const isFull = schedules.length >= maxSchedules;

  if (editing !== undefined) {
    const finish = () => {
      setEditing(undefined);
    };
    return (
      <ScheduleForm
        calls={calls}
        initial={editing.input}
        // 入力しているあいだに、別の画面で上限まで増えることがある。
        isFull={isFull && schedules.every(({ id }) => id !== editing.input.id)}
        isNew={editing.isNew}
        onCancel={finish}
        onSave={(schedule) => {
          onChange({ action: "save", schedule });
          finish();
        }}
      />
    );
  }
  return (
    <ScheduleOverview
      {...props}
      isFull={isFull}
      onAdd={() => {
        setEditing({ input: toNewInput(calls), isNew: true });
      }}
      onDuplicate={(schedule) => {
        // 中身は入っているので、テンプレートは出さない。
        setEditing({ input: toCopiedInput(schedule), isNew: false });
      }}
      onEdit={(schedule) => {
        setEditing({ input: toInput(schedule), isNew: false });
      }}
    />
  );
}
