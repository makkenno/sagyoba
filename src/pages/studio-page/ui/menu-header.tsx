import type { DelayedComment } from "#shared/delayed-comments.ts";
import { ActionIcon, Indicator, Title } from "@mantine/core";
import { CalendarClock } from "lucide-react";
import { t } from "../../../shared/lib/i18n";
import { AiStatus, type AiStatusProps } from "./ai-status";
import { NotificationMenu, type NotificationMenuProps } from "./notification-menu";
import { SettingsMenu, type AiSettingProps } from "./settings-menu";

export type MenuAiProps = AiStatusProps &
  AiSettingProps & { readonly delayedComments: readonly DelayedComment[] };

/** メニューの一番上。アプリの名前、通知、AI の予定、設定、AI の様子。 */
export function MenuHeader({
  ai,
  notifications,
  schedules,
}: {
  readonly ai: MenuAiProps | undefined;
  readonly notifications: NotificationMenuProps;
  readonly schedules: { readonly isRunning: boolean; readonly open: () => void };
}) {
  return (
    <header className="menu-header">
      <Title className="app-title" order={1}>
        Sagyoba
      </Title>
      <NotificationMenu {...notifications} />
      {ai !== undefined && ai.calls.kinds.length + ai.delayedComments.length > 0 && (
        <Indicator processing color="orange" disabled={!schedules.isRunning} offset={5} size={8}>
          <ActionIcon
            aria-label={schedules.isRunning ? t("AI の予定（実行中）") : t("AI の予定")}
            color="gray"
            size="md"
            title={t("AI の予定")}
            variant="subtle"
            onClick={schedules.open}
          >
            <CalendarClock size={18} />
          </ActionIcon>
        </Indicator>
      )}
      <SettingsMenu ai={ai} />
      {ai !== undefined && <AiStatus {...ai} />}
    </header>
  );
}
