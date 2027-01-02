import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { onTestFinished, vi } from "vite-plus/test";
import type { DelayedComment, DelayedCommentChange } from "#shared/delayed-comments.ts";
import { ScheduleBoardSchema, type ScheduleBoard, type ScheduleChange } from "#shared/schedules.ts";
import { defaultAiCallLimit } from "#shared/ai-settings.ts";
import type { AiCalls, AiFolderChange } from "#shared/sync-protocol.ts";
import { FolderPathSchema, SyncedFileNameSchema } from "#shared/values.ts";
import type { SchedulesTab } from "./schedule-overview";
import { SchedulesModal } from "./schedules-modal";

export const work = FolderPathSchema.parse("/work");
const calls: AiCalls = {
  allowedFolders: [work],
  folder: work,
  kinds: ["claude", "codex"],
  limit: defaultAiCallLimit,
  models: { claude: [], codex: [], gemini: [] },
  names: [],
  settings: [],
};
export const morning = {
  days: [1, 2, 3, 4, 5],
  id: "morning",
  kind: "claude",
  prompt: "カンバンを作って",
  settings: {},
  since: "2026-12-21T00:00:00Z",
  state: "on",
  time: "09:00",
  title: "朝のカンバン",
};
const today = SyncedFileNameSchema.parse("today.md");
export const empty = ScheduleBoardSchema.parse({ runs: [], schedules: [], waiting: [] });

/** 予定の画面を出す。タブは、画面の外で覚える。 */
export function renderSchedules(
  board: ScheduleBoard = empty,
  allowed: AiCalls["allowedFolders"] = [work],
  delayedComments: readonly DelayedComment[] = [],
) {
  const onChangeDelayedComment = vi.fn<(change: DelayedCommentChange) => void>();
  const onChange = vi.fn<(change: ScheduleChange) => void>();
  const onChangeFolder = vi.fn<(change: AiFolderChange) => void>();
  const onOpenFile = vi.fn<(name: string) => boolean>(() => true);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  onTestFinished(() => {
    root.unmount();
    container.remove();
  });
  let tab: SchedulesTab = "schedules";
  const show = (shown: ScheduleBoard) => {
    root.render(
      <MantineProvider>
        <SchedulesModal
          isOpen
          board={shown}
          calls={Object.assign({}, calls, { allowedFolders: allowed })}
          files={[{ name: today, title: "今日" }]}
          delayedComments={delayedComments}
          onChange={onChange}
          onChangeDelayedComment={onChangeDelayedComment}
          onChangeFolder={onChangeFolder}
          onChangeTab={(opened) => {
            tab = opened;
            show(shown);
          }}
          onClose={() => {}}
          onOpenFile={onOpenFile}
          tab={tab}
        />
      </MantineProvider>,
    );
  };
  show(board);
  return { onChange, onChangeDelayedComment, onChangeFolder, onOpenFile, show };
}
