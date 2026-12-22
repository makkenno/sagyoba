import { Button, Chip, Group, NativeSelect, Text, Textarea, TextInput } from "@mantine/core";
import { useState } from "react";
import { aiLabels, type AiKind } from "#shared/ai-settings.ts";
import type { ScheduleDraft } from "#shared/schedules.ts";
import type { AiCalls } from "#shared/sync-protocol.ts";
import { t } from "../../../../shared/lib/i18n";
import { readAiSettings } from "../../model/ai-settings";
import { toAiSettingsDraft } from "../../model/ai-settings-draft";
import { AiSettingsFields } from "../ai-settings-fields";
import { scheduleTemplates, toScheduleDraft, type ScheduleInput } from "./schedule-draft";
import { everyDay, toRepeat, weekdayChoices, workdays, type Repeat } from "./schedule-labels";

type ScheduleFormProps = {
  readonly calls: Pick<AiCalls, "kinds" | "models">;
  readonly initial: ScheduleInput;
  readonly isNew: boolean;
  readonly onCancel: () => void;
  readonly onSave: (schedule: ScheduleDraft) => void;
};

/** 予定を作るか、直す。 */
export function ScheduleForm({ calls, initial, isNew, onCancel, onSave }: ScheduleFormProps) {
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
        if (draft !== undefined) onSave(draft);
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
      <AiFields calls={calls} input={input} onChange={change} />
      <Group gap="xs" justify="flex-end">
        <Button variant="default" onClick={onCancel}>
          {t("キャンセル")}
        </Button>
        <Button disabled={draft === undefined} type="submit">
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
  // 全部の曜日を選んでも、選ぶ欄を閉じない。
  const [repeat, setRepeat] = useState<Repeat>(() => toRepeat(days));
  // ひな形を選ぶと、曜日が外から変わる。
  const shown = repeat === "chosen" ? repeat : toRepeat(days);
  return (
    <>
      <div className="schedule-fields">
        <NativeSelect
          data={[
            { label: t("毎日"), value: "daily" },
            { label: t("平日（月〜金）"), value: "workdays" },
            { label: t("曜日を選ぶ"), value: "chosen" },
          ]}
          label={t("繰り返し")}
          value={shown}
          onChange={({ currentTarget: { value } }) => {
            setRepeat(value === "daily" || value === "workdays" ? value : "chosen");
            if (value === "daily") onChange({ days: everyDay });
            if (value === "workdays") onChange({ days: workdays });
          }}
        />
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
      {shown === "chosen" && (
        <fieldset aria-label={t("曜日")} className="schedule-days">
          {weekdayChoices.map(({ day, label }) => (
            <Chip
              key={day}
              checked={days.includes(day)}
              size="xs"
              onChange={(isChecked) => {
                const others = days.filter((chosen) => chosen !== day);
                onChange({ days: isChecked ? [...others, day] : others });
              }}
            >
              {label}
            </Chip>
          ))}
        </fieldset>
      )}
    </>
  );
}

function AiFields({
  calls: { kinds, models },
  input: { ai, kind },
  onChange,
}: FieldsProps & Pick<ScheduleFormProps, "calls">) {
  // 今はこの PC にない AI を選んでいても、消さずに見せる。
  const choices: readonly AiKind[] = kinds.includes(kind) ? kinds : [kind, ...kinds];
  return (
    <div className="schedule-fields">
      <NativeSelect
        data={choices.map((choice) => ({ label: aiLabels[choice], value: choice }))}
        label={t("使う AI")}
        size="xs"
        value={kind}
        onChange={({ currentTarget: { value } }) => {
          const chosen = choices.find((choice) => choice === value) ?? kind;
          onChange({ ai: toAiSettingsDraft(readAiSettings(chosen)), kind: chosen });
        }}
      />
      <AiSettingsFields
        draft={ai}
        kind={kind}
        models={models[kind]}
        onDraft={(draft) => {
          onChange({ ai: draft });
        }}
      />
    </div>
  );
}
