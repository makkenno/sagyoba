import { Button, Chip, Group, Text, Textarea, TextInput } from "@mantine/core";
import { useState } from "react";
import type { ScheduleDraft } from "#shared/schedules.ts";
import type { AiCalls } from "#shared/sync-protocol.ts";
import { t } from "../../../../shared/lib/i18n";
import { ScheduleAiFields } from "./schedule-ai-fields";
import { scheduleTemplates, toScheduleDraft, type ScheduleInput } from "./schedule-draft";
import { everyDay, toRepeat, weekdayChoices, workdays } from "./schedule-labels";
import { ScheduleLimit } from "./schedule-limit";

type ScheduleFormProps = {
  readonly calls: Pick<AiCalls, "kinds" | "models">;
  readonly initial: ScheduleInput;
  /** 上限に達していて、この予定を足せない。 */
  readonly isFull: boolean;
  readonly isNew: boolean;
  readonly onCancel: () => void;
  readonly onSave: (schedule: ScheduleDraft) => void;
};

/** 予定を作るか、直す。 */
export function ScheduleForm({
  calls,
  initial,
  isFull,
  isNew,
  onCancel,
  onSave,
}: ScheduleFormProps) {
  const [input, setInput] = useState(initial);
  const change = (changes: Partial<ScheduleInput>) => {
    setInput((current) => Object.assign({}, current, changes));
  };
  const draft = toScheduleDraft(input, calls.models);
  return (
    <form
      className="schedule-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (draft !== undefined && !isFull) onSave(draft);
      }}
    >
      {isNew && <Templates onChoose={change} />}
      <TextInput
        data-autofocus
        label={t("予定の名前")}
        maxLength={80}
        value={input.title}
        onChange={({ currentTarget: { value } }) => {
          change({ title: value });
        }}
      />
      <Textarea
        autosize
        description={t(
          "AI に読んでほしいものと、作ってほしいものを書いてください。AI はこの PC のファイルを読めます。読んだ内容は、使用する AI のサービスに送信されます。",
        )}
        label={t("依頼内容")}
        maxLength={10_000}
        maxRows={12}
        minRows={4}
        value={input.prompt}
        onChange={({ currentTarget: { value } }) => {
          change({ prompt: value });
        }}
      />
      <TimeFields input={input} onChange={change} />
      <ScheduleAiFields calls={calls} input={input} onChange={change} />
      {isFull && <ScheduleLimit />}
      <Group gap="xs" justify="flex-end">
        <Button variant="default" onClick={onCancel}>
          {t("キャンセル")}
        </Button>
        <Button disabled={draft === undefined || isFull} type="submit">
          {t("保存する")}
        </Button>
      </Group>
    </form>
  );
}

function Templates({ onChoose }: { readonly onChoose: (changes: Partial<ScheduleInput>) => void }) {
  return (
    <div>
      <Text mb={6} size="sm">
        {t("テンプレートから始める")}
      </Text>
      <Group gap="xs">
        {scheduleTemplates.map((template) => (
          <Button
            key={template.title}
            size="compact-sm"
            variant="default"
            onClick={() => {
              onChoose(template);
            }}
          >
            {template.title}
          </Button>
        ))}
      </Group>
    </div>
  );
}

type FieldsProps = {
  readonly input: ScheduleInput;
  readonly onChange: (changes: Partial<ScheduleInput>) => void;
};

function TimeFields({ input: { days, lastDay, time }, onChange }: FieldsProps) {
  const repeat = toRepeat(days);
  return (
    <>
      <fieldset className="schedule-days">
        <legend>{t("曜日")}</legend>
        {weekdayChoices.map(({ day, label }) => (
          <Chip
            key={day}
            checked={days.includes(day)}
            size="sm"
            onChange={(isChecked) => {
              const others = days.filter((chosen) => chosen !== day);
              onChange({ days: isChecked ? [...others, day] : others });
            }}
          >
            {label}
          </Chip>
        ))}
        <Button
          aria-pressed={repeat === "daily"}
          size="compact-sm"
          variant="subtle"
          onClick={() => {
            onChange({ days: everyDay });
          }}
        >
          {t("毎日")}
        </Button>
        <Button
          aria-pressed={repeat === "workdays"}
          size="compact-sm"
          variant="subtle"
          onClick={() => {
            onChange({ days: workdays });
          }}
        >
          {t("平日")}
        </Button>
      </fieldset>
      <div className="schedule-fields">
        <TextInput
          label={t("時刻")}
          type="time"
          value={time}
          onChange={({ currentTarget: { value } }) => {
            onChange({ time: value });
          }}
        />
        <TextInput
          label={t("終了日（任意）")}
          type="date"
          value={lastDay}
          onChange={({ currentTarget: { value } }) => {
            onChange({ lastDay: value });
          }}
        />
      </div>
    </>
  );
}
