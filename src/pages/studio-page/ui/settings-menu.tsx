import { changeLanguage, readLanguageSetting, t } from "../../../shared/lib/i18n";
import { ActionIcon, Popover, SegmentedControl, Stack, useMantineColorScheme } from "@mantine/core";
import { MonitorCog, Moon, Settings, Sun } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { setNoteWidth, useNoteWidth } from "../model/note-width";
import { AiCallLimitSetting, type AiCallLimitSettingProps } from "./ai-call-limit-setting";
import { AiFolderSetting, type AiFolderSettingProps } from "./ai-folder-setting";
import { AiInstructionsSetting, type AiInstructionsSettingProps } from "./ai-instructions-setting";
import { AppUpdateSetting, type AppUpdateSettingProps } from "./app-update";
import { TrashFilesModal } from "./trash-files-modal";
import { TrashSetting, type TrashSettingProps } from "./trash-setting";

export type AiSettingProps = AiFolderSettingProps &
  AiInstructionsSettingProps &
  Pick<AiCallLimitSettingProps, "onChangeLimit"> &
  Omit<TrashSettingProps, "onOpenFiles"> &
  AppUpdateSettingProps;

type SettingsMenuProps = { readonly ai: AiSettingProps | undefined };

/** 画面の設定。消したファイルの一覧は、設定を閉じて広く出す。 */
export function SettingsMenu({ ai }: SettingsMenuProps) {
  const [isTrashOpen, setIsTrashOpen] = useState(false);
  // 接続が切れたら閉じる。つながり直したときに、古い一覧で開き直さない。
  if (ai === undefined && isTrashOpen) setIsTrashOpen(false);
  return (
    <>
      <SettingsPopover
        ai={ai}
        onOpenTrash={() => {
          setIsTrashOpen(true);
        }}
      />
      {ai !== undefined && (
        <TrashFilesModal
          isOpen={isTrashOpen}
          onRequestTrashFile={ai.onRequestTrashFile}
          onClose={() => {
            setIsTrashOpen(false);
          }}
        />
      )}
    </>
  );
}

function SettingsPopover({
  ai,
  onOpenTrash,
}: SettingsMenuProps & { readonly onOpenTrash: () => void }) {
  // 外を押して閉じても、書きかけの指示を失わないよう、閉じているあいだも覚えておく。
  const [draft, setDraft] = useState<string>();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Popover
      // スマホではキーボードが出ると設定のボタンが画面の外へ出る。一緒に隠すと、入力が続けられない。
      hideDetached={false}
      opened={isOpen}
      position="bottom-start"
      shadow="md"
      trapFocus
      width={300}
      withArrow
      onChange={setIsOpen}
      onClose={() => {
        if (draft?.trim() === ai?.instructions) setDraft(undefined);
      }}
      onOpen={() => {
        // AI がファイルを変えることもあるので、開くたびにごみ箱の大きさを読む。
        ai?.onChangeTrash({ action: "read" });
      }}
    >
      <Popover.Target>
        <ActionIcon
          aria-label={t("設定")}
          color="gray"
          size="md"
          title={t("設定")}
          variant="subtle"
          onClick={() => {
            setIsOpen((before) => !before);
          }}
        >
          <Settings size={18} />
        </ActionIcon>
      </Popover.Target>
      <Popover.Dropdown aria-label={t("設定")}>
        <Stack className="settings" gap="md">
          {ai !== undefined && (
            <AppUpdateSetting
              update={ai.update}
              updateCheck={ai.updateCheck}
              onCheckUpdate={ai.onCheckUpdate}
              onUpdate={ai.onUpdate}
            />
          )}
          <ThemeSetting />
          <LanguageSetting />
          <NoteWidthSetting />
          {ai !== undefined && (
            <AiInstructionsSetting
              draft={draft}
              instructions={ai.instructions}
              onChangeInstructions={ai.onChangeInstructions}
              onDraft={setDraft}
            />
          )}
          {ai !== undefined && ai.calls.kinds.length > 0 && (
            <>
              <AiFolderSetting calls={ai.calls} onChangeFolder={ai.onChangeFolder} />
              <AiCallLimitSetting limit={ai.calls.limit} onChangeLimit={ai.onChangeLimit} />
            </>
          )}
          {ai !== undefined && (
            <TrashSetting
              onChangeTrash={ai.onChangeTrash}
              onRequestTrashFile={ai.onRequestTrashFile}
              onOpenFiles={() => {
                setIsOpen(false);
                onOpenTrash();
              }}
            />
          )}
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}

function ThemeSetting() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();

  return (
    <Setting label={t("テーマ")}>
      {(labelId) => (
        <SegmentedControl
          fullWidth
          aria-labelledby={labelId}
          data={[
            {
              label: <IconLabel icon={<MonitorCog size={14} />} label={t("自動")} />,
              value: "auto",
            },
            { label: <IconLabel icon={<Sun size={14} />} label={t("ライト")} />, value: "light" },
            { label: <IconLabel icon={<Moon size={14} />} label={t("ダーク")} />, value: "dark" },
          ]}
          size="xs"
          value={colorScheme}
          onChange={(value) => {
            setColorScheme(toColorScheme(value));
          }}
        />
      )}
    </Setting>
  );
}

/** 言語の名前は、読めない言語になっていても戻せるよう、その言語で書く。 */
function LanguageSetting() {
  return (
    <Setting label={t("言語")}>
      {(labelId) => (
        <SegmentedControl
          fullWidth
          aria-labelledby={labelId}
          data={[
            { label: t("自動"), value: "auto" },
            { label: "日本語", value: "ja" },
            { label: "English", value: "en" },
          ]}
          size="xs"
          value={readLanguageSetting()}
          onChange={(value) => {
            changeLanguage(value === "en" || value === "ja" ? value : "auto");
          }}
        />
      )}
    </Setting>
  );
}

function NoteWidthSetting() {
  const width = useNoteWidth();
  return (
    <Setting label={t("ノートの幅")}>
      {(labelId) => (
        <SegmentedControl
          fullWidth
          aria-labelledby={labelId}
          data={[
            { label: t("標準"), value: "normal" },
            { label: t("全幅"), value: "full" },
          ]}
          size="xs"
          value={width}
          onChange={(value) => {
            setNoteWidth(value === "full" ? value : "normal");
          }}
        />
      )}
    </Setting>
  );
}

function Setting({
  children,
  label,
}: {
  readonly children: (labelId: string) => ReactNode;
  readonly label: string;
}) {
  const labelId = useId();
  return (
    <div className="setting">
      <span className="setting-label" id={labelId}>
        {label}
      </span>
      {children(labelId)}
    </div>
  );
}

function IconLabel({ icon, label }: { readonly icon: ReactNode; readonly label: string }) {
  return (
    <span className="setting-option">
      {icon}
      {label}
    </span>
  );
}

function toColorScheme(value: string): "auto" | "dark" | "light" {
  return value === "dark" || value === "light" ? value : "auto";
}
