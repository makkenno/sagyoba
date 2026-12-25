import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, onTestFinished, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  DelayedCommentSchema,
  type DelayedComment,
  type DelayedCommentChange,
} from "#shared/delayed-comments.ts";
import {
  maxSchedules,
  ScheduleBoardSchema,
  type ScheduleBoard,
  type ScheduleChange,
} from "#shared/schedules.ts";
import { defaultAiCallLimit } from "#shared/ai-settings.ts";
import type { AiCalls, AiFolderChange } from "#shared/sync-protocol.ts";
import { FolderPathSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { SchedulesModal } from "./schedules-modal";
import "@mantine/core/styles.css";

const work = FolderPathSchema.parse("/work");
const calls: AiCalls = {
  allowedFolders: [work],
  folder: work,
  kinds: ["claude", "codex"],
  limit: defaultAiCallLimit,
  models: { claude: [], codex: [], gemini: [] },
  names: [],
  settings: [],
};
const morning = {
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
const empty = ScheduleBoardSchema.parse({ runs: [], schedules: [] });

afterEach(() => {
  localStorage.clear();
});

function render(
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
          onClose={() => {}}
          onOpenFile={onOpenFile}
        />
      </MantineProvider>,
    );
  };
  show(board);
  return { onChange, onChangeDelayedComment, onChangeFolder, onOpenFile, show };
}

async function openMenu(title: string) {
  await page.getByRole("button", { name: `「${title}」の操作` }).click();
}

it("lists the schedules in the order of the day, with how the last run ended", async () => {
  render(
    ScheduleBoardSchema.parse({
      runs: [
        {
          id: "r-listed",
          outcome: { endedAt: "2026-12-22T00:03:00Z", files: [], kind: "finished" },
          schedule: "morning",
          startedAt: "2026-12-22T00:00:00Z",
          title: "朝のカンバン",
          trigger: "on-time",
        },
      ],
      schedules: [{ ...morning, id: "evening", time: "18:00", title: "夕方の振り返り" }, morning],
    }),
  );
  const first = page.getByRole("listitem").nth(0);
  const second = page.getByRole("listitem").nth(1);
  await expect.element(first.getByText("朝のカンバン")).toBeVisible();
  await expect.element(first.getByText("前回")).toBeVisible();
  await expect.element(second.getByText("夕方の振り返り")).toBeVisible();
  await expect.element(second.getByText("前回")).not.toBeInTheDocument();
});

it("makes a schedule from a template, on the chosen days and until the last day", async () => {
  const { onChange } = render();
  await page.getByRole("button", { name: "予定を作成" }).click();
  await expect.element(page.getByRole("button", { name: "保存する" })).toBeDisabled();
  await page.getByRole("button", { name: "夕方の振り返り" }).click();
  await page.getByLabelText("時刻").fill("17:30");
  await page.getByLabelText("終了日（任意）").fill("2027-01-31");
  await page.getByText("土", { exact: true }).click();
  await page.getByText("日", { exact: true }).click();
  await page.getByRole("combobox", { name: "使う AI" }).selectOptions("Codex");
  await page.getByRole("button", { name: "保存する" }).click();
  expect(onChange.mock.calls[0]?.[0]).toMatchObject({
    action: "save",
    schedule: {
      days: [1, 2, 3, 4, 5],
      kind: "codex",
      lastDay: "2027-01-31",
      state: "on",
      time: "17:30",
      title: "夕方の振り返り",
    },
  });
  await expect.element(page.getByRole("button", { name: "予定を作成" })).toBeVisible();
});

it("turns a schedule off, runs it now, edits it, and deletes it after asking", async () => {
  const { onChange } = render(ScheduleBoardSchema.parse({ runs: [], schedules: [morning] }));
  await expect.element(page.getByText("平日", { exact: true })).toBeInTheDocument();
  await expect.element(page.getByText("09:00", { exact: true })).toBeVisible();
  await page.getByRole("switch", { name: "「朝のカンバン」を有効にする" }).click({ force: true });
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({ schedule: expect.objectContaining({ state: "off" }) as unknown }),
  );
  await page.getByRole("button", { name: "「朝のカンバン」を編集" }).click();
  await page.getByLabelText("予定の名前").fill("朝会の準備");
  await page.getByRole("button", { name: "保存する" }).click();
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({
      schedule: expect.objectContaining({ id: "morning", title: "朝会の準備" }) as unknown,
    }),
  );
  await page.getByRole("button", { name: "「朝のカンバン」を今すぐ実行" }).click();
  expect(onChange).toHaveBeenLastCalledWith({ action: "run", id: "morning" });
  await openMenu("朝のカンバン");
  await page.getByRole("menuitem", { name: "削除" }).click();
  const remove = page.getByRole("button", { name: "「朝のカンバン」を削除" });
  await expect.element(remove).toBeVisible();
  expect(onChange).toHaveBeenCalledTimes(3);
  await remove.click();
  expect(onChange).toHaveBeenLastCalledWith({ action: "delete", id: "morning" });
});

it("duplicates a schedule into a new one, after the copy is checked and saved", async () => {
  const { onChange } = render(ScheduleBoardSchema.parse({ runs: [], schedules: [morning] }));
  await openMenu("朝のカンバン");
  await page.getByRole("menuitem", { name: "複製" }).click();
  expect(onChange).not.toHaveBeenCalled();
  await expect.element(page.getByLabelText("予定の名前")).toHaveValue("朝のカンバン のコピー");
  await page.getByLabelText("時刻").fill("10:00");
  await page.getByRole("button", { name: "保存する" }).click();
  const change = onChange.mock.calls[0]?.[0];
  expect(change).toMatchObject({
    action: "save",
    schedule: {
      days: morning.days,
      kind: "claude",
      prompt: "カンバンを作って",
      state: "on",
      time: "10:00",
      title: "朝のカンバン のコピー",
    },
  });
  expect(change).not.toHaveProperty("schedule.id", "morning");
});

const withSchedules = (count: number) =>
  ScheduleBoardSchema.parse({
    runs: [],
    schedules: Array.from({ length: count }, (_, index) => ({
      ...morning,
      id: `s-${index}`,
      title: `予定${index}`,
    })),
  });
const limit = /^予定は20件まで作成できます。/u;

it("says why no schedule can be added at the limit, and still saves an edit", async () => {
  const { onChange, show } = render(withSchedules(maxSchedules));
  await expect.element(page.getByText(limit)).toBeVisible();
  await expect.element(page.getByRole("button", { name: "予定を作成" })).toBeDisabled();
  await openMenu("予定0");
  await expect.element(page.getByRole("menuitem", { name: "複製" })).toBeDisabled();
  await userEvent.keyboard("{Escape}");
  await page.getByRole("button", { name: "「予定0」を編集" }).click();
  await page.getByRole("button", { name: "保存する" }).click();
  expect(onChange).toHaveBeenCalledOnce();
  show(withSchedules(maxSchedules - 1));
  await expect.element(page.getByRole("button", { name: "予定を作成" })).toBeEnabled();
  await expect.element(page.getByText(limit)).not.toBeInTheDocument();
});

it("keeps what was typed when the limit is reached before saving", async () => {
  const { show } = render(withSchedules(maxSchedules - 1));
  await openMenu("予定0");
  await page.getByRole("menuitem", { name: "複製" }).click();
  await page.getByLabelText("予定の名前").fill("新しい予定");
  show(withSchedules(maxSchedules));
  await expect.element(page.getByText(limit)).toBeVisible();
  await expect.element(page.getByRole("button", { name: "保存する" })).toBeDisabled();
  await expect.element(page.getByLabelText("予定の名前")).toHaveValue("新しい予定");
  show(withSchedules(maxSchedules - 1));
  await expect.element(page.getByRole("button", { name: "保存する" })).toBeEnabled();
});

it("shows when each run started and how it ended, and opens a file it changed", async () => {
  const run = { schedule: "morning", startedAt: "2026-12-22T00:00:00Z", title: "朝のカンバン" };
  const ended = { endedAt: "2026-12-22T00:03:00Z", files: ["today.md", "gone.md"] };
  const board = ScheduleBoardSchema.parse({
    runs: [
      { ...run, id: "r-3", outcome: { kind: "running" }, trigger: "manual" },
      {
        ...run,
        id: "r-2",
        outcome: { ...ended, files: [], kind: "failed", reason: "ログインしてください" },
        trigger: "on-time",
      },
      {
        ...run,
        id: "r-1",
        outcome: { ...ended, kind: "finished", text: "カードを3枚作りました" },
        trigger: "late",
      },
    ],
    schedules: [morning],
  });
  const { onChange, onOpenFile } = render(board);
  await expect.element(page.getByText(/・3分・遅れて実行$/u)).toBeVisible();
  await expect.element(page.getByText("ログインしてください")).toBeVisible();
  await page.getByText("AI の報告を読む").click();
  await expect.element(page.getByText("カードを3枚作りました")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "gone.md" })).toBeDisabled();
  await page.getByRole("button", { name: "today.md" }).click();
  expect(onOpenFile).toHaveBeenCalledWith("today.md");
  const stop = page.getByRole("button", { name: "「朝のカンバン」の実行を止める" });
  await stop.click();
  await stop.click();
  expect(onChange).toHaveBeenCalledWith({ action: "stop", id: "morning" });
  // 見た結果は、もう知らせない。
  expect(localStorage.getItem("sagyoba.seen-schedule-runs")).toContain('"r-2","r-1"');
});

it("asks for permission before schedules can run in the folder", async () => {
  const { onChangeFolder } = render(empty, []);
  await page.getByRole("button", { name: "このフォルダで許可する" }).click();
  await page.getByRole("button", { name: "許可する", exact: true }).click();
  expect(onChangeFolder).toHaveBeenCalledWith({ action: "allow", folder: "/work" });
});

it("lists the comments of every file that wait for their time, and cancels after asking", async () => {
  const comment = DelayedCommentSchema.parse({
    id: "c-later",
    name: "today.md",
    place: { kind: "start" },
    sendAt: "2099-01-31T00:00:00Z",
    text: "進んだか見て",
  });
  const stuck = DelayedCommentSchema.parse({
    ...comment,
    id: "c-stuck",
    sendAt: "2020-01-31T00:00:00Z",
    text: "消した会話へ",
  });
  const { onChangeDelayedComment } = render(empty, [work], [comment, stuck]);
  const first = page.getByRole("listitem").filter({ hasText: "進んだか見て" });
  await expect.element(first.getByText(/^2099\/1\/31 \d+:\d{2} に送信$/u)).toBeVisible();
  await expect.element(page.getByText(/削除されているため、送信できません/u)).toBeVisible();
  await first.getByRole("button", { name: "今すぐ送る" }).click();
  expect(onChangeDelayedComment).toHaveBeenLastCalledWith({ action: "send", id: "c-later" });
  await first.getByRole("button", { name: "送信を取り消す" }).click();
  await first.getByRole("button", { name: "送信を取り消す" }).click();
  expect(onChangeDelayedComment).toHaveBeenLastCalledWith({ action: "cancel", id: "c-later" });
});
