import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { expect, it, onTestFinished, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { defaultAiCallLimit } from "#shared/ai-settings.ts";
import {
  ByteCountSchema,
  ItemCountSchema,
  TrashFileIdSchema,
  type TrashedFile,
  type TrashFileRequest,
} from "#shared/trash.ts";
import {
  AiInstructionsSchema,
  FileTextSchema,
  FolderPathSchema,
  SyncedFileNameSchema,
  WrittenAtSchema,
} from "#shared/values.ts";
import { receiveTrashFiles } from "../model/file-sync/trash-files";
import { receiveTrashStatus } from "../model/file-sync/trash-status";
import { toDateTimeLabel } from "../model/updated-at-label";
import { SettingsMenu, type AiSettingProps } from "./settings-menu";
import "@mantine/core/styles.css";
import "./panel.css";
import "./studio-page.css";

const toFile = (name: string, trashedAt: string): TrashedFile => ({
  id: TrashFileIdSchema.parse(`${trashedAt.replaceAll(":", "-")}-${name}`),
  name: SyncedFileNameSchema.parse(name),
  trashedAt: WrittenAtSchema.parse(trashedAt),
});

const note = toFile("ノート.md", "2026-12-30T01:02:03.000Z");
const page1 = toFile("説明.html", "2026-12-29T01:02:03.000Z");
const nothing = { bytes: ByteCountSchema.parse(0), count: ItemCountSchema.parse(0) };
const dialog = page.getByRole("dialog", { name: "ごみ箱" });
const rows = dialog.getByRole("list", { name: "削除したファイル" }).getByRole("button");
const restore = dialog.getByRole("button", { name: "ファイルを元に戻す" });

/** 設定から、消したファイルの一覧を開いたところから始める。 */
async function openTrash(files: readonly TrashedFile[]) {
  const onRequest = vi.fn<(request: TrashFileRequest) => void>();
  const work = FolderPathSchema.parse("/work");
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  onTestFinished(() => {
    root.unmount();
    container.remove();
  });
  const ai: AiSettingProps = {
    calls: {
      allowedFolders: [],
      folder: work,
      kinds: [],
      limit: defaultAiCallLimit,
      models: { claude: [], codex: [], gemini: [] },
      names: [],
      settings: [],
    },
    instructions: AiInstructionsSchema.parse(""),
    onChangeFolder: () => {},
    onChangeInstructions: () => {},
    onChangeLimit: () => {},
    onChangeTrash: () => {},
    onCheckUpdate: () => {},
    onRequestTrashFile: onRequest,
    onUpdate: () => {},
    update: undefined,
  };
  /** つながっていなければ、AI の設定とごみ箱は出ない。 */
  const show = (isConnected: boolean) => {
    root.render(
      <MantineProvider>
        <SettingsMenu ai={isConnected ? ai : undefined} />
      </MantineProvider>,
    );
  };
  show(true);
  receiveTrashStatus({
    files: { bytes: ByteCountSchema.parse(10), count: ItemCountSchema.parse(files.length) },
    keep: "30",
    unusedImages: nothing,
  });
  await page.getByRole("button", { name: "設定" }).click();
  await page.getByRole("button", { name: "削除したファイルを見る" }).click();
  expect(onRequest.mock.calls).toEqual([[{ action: "list" }]]);
  await expect.element(dialog.getByText("読み込んでいます")).toBeVisible();
  receiveTrashFiles({ files, kind: "list" });
  return { onRequest, show };
}

it("shows the contents of a deleted file, and restores it", async () => {
  const { onRequest } = await openTrash([note, page1]);
  await expect
    .element(page.getByRole("button", { name: "ごみ箱を空にする" }))
    .not.toBeInTheDocument();
  await expect.element(rows.nth(0).getByText("ノート.md")).toBeVisible();
  await expect
    .element(rows.nth(0).getByText(toDateTimeLabel(note.trashedAt), { exact: false }))
    .toBeVisible();

  await rows.nth(1).click();
  expect(onRequest).toHaveBeenLastCalledWith({ action: "read", id: page1.id });
  const text = FileTextSchema.parse("<h1>説明</h1>");
  receiveTrashFiles({ id: page1.id, kind: "text", text });
  await expect
    .element(dialog.getByRole("region", { name: "ファイルの中身" }))
    .toHaveTextContent(text);

  await restore.click();
  expect(onRequest).toHaveBeenLastCalledWith({ action: "restore", id: page1.id });
  receiveTrashFiles({ files: [note], id: page1.id, kind: "restored", name: page1.name });
  const result = dialog.getByText("「説明.html」を元に戻しました", { exact: false });
  await expect.element(result).toBeVisible();
  await expect.element(rows.getByText("ノート.md")).toBeVisible();
  // 続けて2回押したときの、もうごみ箱にないという返事。
  receiveTrashFiles({ files: [note], id: page1.id, kind: "restored" });
  await expect.element(result).toBeVisible();
});

it("goes back to the same row of the list", async () => {
  await openTrash([note, page1]);
  await rows.nth(1).click();
  await dialog.getByRole("button", { name: "一覧に戻る" }).click();
  await expect.element(rows.nth(1)).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
});

it("stays closed when the connection comes back", async () => {
  const { show } = await openTrash([note]);
  await expect.element(rows).toBeVisible();
  show(false);
  await expect.element(dialog).not.toBeInTheDocument();
  show(true);
  await page.getByRole("button", { name: "設定" }).click();
  await expect.element(page.getByRole("button", { name: "削除したファイルを見る" })).toBeVisible();
  await expect.element(dialog).not.toBeInTheDocument();
});

it("tells the new name when the name is used, and when the file could not be restored", async () => {
  await openTrash([note, page1]);
  await rows.nth(0).click();
  receiveTrashFiles({ id: note.id, kind: "text" });
  await expect
    .element(dialog.getByText("中身を読めませんでした。", { exact: false }))
    .toBeVisible();
  receiveTrashFiles({ files: [note, page1], id: note.id, kind: "restored" });
  await expect
    .element(dialog.getByRole("alert").getByText("元に戻せませんでした", { exact: false }))
    .toBeVisible();
  await expect.element(restore).toBeVisible();
  const name = SyncedFileNameSchema.parse("ノート-2.md");
  receiveTrashFiles({ files: [page1], id: note.id, kind: "restored", name });
  await expect
    .element(dialog.getByRole("alert").getByText("「ノート-2.md」という名前で", { exact: false }))
    .toBeVisible();
});
