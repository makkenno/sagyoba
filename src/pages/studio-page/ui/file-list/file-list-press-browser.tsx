import { MantineProvider } from "@mantine/core";
import type { ComponentProps } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { cdp, page } from "vite-plus/test/browser/context";
import { FileTextSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { toFile } from "../../model/file-sync/file-sync-test-session";
import { FilesPanel } from "../files-panel";
import "@mantine/core/styles.css";
import "../studio-page.css";

type PanelProps = ComponentProps<typeof FilesPanel>;

const ignore = () => {};
const onOpenLine = vi.fn<PanelProps["onOpenLine"]>();
const onSelectFile = vi.fn<(id: string) => void>();
const toName = (id: string) => SyncedFileNameSchema.parse(`${id}.md`);
const toId = (id: string) => `file:dir:${toName(id)}`;
let root: Root;
let container: HTMLElement;

/** 更新の新しい順に渡したファイルを、一覧に出す。 */
const show = (ids: readonly string[], { text = "", title = (id: string) => id } = {}) => {
  const fileSync: PanelProps["fileSync"] = {
    commentLogs: new Map(),
    folders: {
      canChange: true,
      change: ignore,
      directoryKey: undefined,
      fail: ignore,
      layout: undefined,
    },
    isConnected: true,
    receivedFiles: new Map(
      ids.map((id) => {
        const name = toName(id);
        return [name, toFile("1", FileTextSchema.parse(text), name)];
      }),
    ),
    unreadableFiles: [],
  };
  root.render(
    <MantineProvider>
      <FilesPanel
        fileSync={fileSync}
        header={undefined}
        selectedStudioFileId={undefined}
        side={{ document: undefined, toggle: ignore }}
        studioFiles={ids.map((id) => ({
          id: toId(id),
          kind: "note",
          title: title(id),
          updatedAt: "2026-01-01T00:00:00.000Z",
        }))}
        onCreateFile={ignore}
        onDeleteFile={ignore}
        onDuplicateFile={ignore}
        onImportFile={async () => {}}
        onOpenLine={onOpenLine}
        onOpenThread={ignore}
        onRenameFile={ignore}
        onSelectFile={onSelectFile}
      />
    </MantineProvider>,
  );
};

const readTitles = () =>
  [...document.querySelectorAll(".diagram-list-item p")].map((title) =>
    title.textContent.replace(/\.md$/u, ""),
  );

const readPassages = () => document.querySelectorAll(".found-passage").length;

/** 画面に描き終わるまで待つ。並びが変わらないことを確かめる前に使う。 */
const waitForPaint = async () => {
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
};

const findCenter = (pressed: Element) => {
  const { height, left, top, width } = pressed.getBoundingClientRect();
  // テストの画面は iframe の中にあり、縮めて出ることがある。
  const frame = window.frameElement?.getBoundingClientRect();
  const scale = (frame?.width ?? window.innerWidth) / window.innerWidth;
  return {
    x: (frame?.left ?? 0) + (left + width / 2) * scale,
    y: (frame?.top ?? 0) + (top + height / 2) * scale,
  };
};

const findRow = (id: string) => {
  const row = document.querySelector(`[data-file="${toName(id)}"]`);
  if (row === null) throw new Error(`一覧に ${id} がありません`);
  return row;
};

type Point = ReturnType<typeof findCenter>;

/** 実際のマウスと同じイベントを、押すときと離すときに分けて送る。 */
const sendMouse = async (type: "mouseMoved" | "mousePressed" | "mouseReleased", point: Point) => {
  await cdp().send("Input.dispatchMouseEvent", {
    ...point,
    button: type === "mouseMoved" ? "none" : "left",
    clickCount: type === "mouseMoved" ? 0 : 1,
    type,
  });
};

/** クリックにならない押し方。 */
const sendPointer = (type: "pointerdown" | "pointerup") => {
  findRow("二").dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0 }));
};

beforeEach(async () => {
  localStorage.clear();
  onOpenLine.mockClear();
  onSelectFile.mockClear();
  container = document.createElement("div");
  container.className = "app-shell";
  container.style.width = "280px";
  document.body.append(container);
  root = createRoot(container);
  show(["一", "二", "三"]);
  await vi.waitUntil(() => readTitles().length === 3);
});

afterEach(() => {
  root.unmount();
  container.remove();
});

it("opens the pressed file even when the order changes during the press", async () => {
  const point = findCenter(findRow("二"));
  await sendMouse("mousePressed", point);
  show(["三", "一", "二"]);
  await waitForPaint();
  expect(readTitles()).toStrictEqual(["一", "二", "三"]);
  await sendMouse("mouseReleased", point);
  await expect.poll(() => onSelectFile.mock.calls).toStrictEqual([[toId("二")]]);
  await expect.poll(readTitles).toStrictEqual(["三", "一", "二"]);
});

it("opens the pressed file when the order changes between the release and the click", async () => {
  const point = findCenter(findRow("二"));
  await sendMouse("mousePressed", point);
  // 指で押したときと同じく、離してからクリックが届く前に並びが変わる。
  window.addEventListener(
    "pointerup",
    () => {
      flushSync(() => {
        show(["三", "一", "二"]);
      });
    },
    { once: true },
  );
  await sendMouse("mouseReleased", point);
  await expect.poll(() => onSelectFile.mock.calls).toStrictEqual([[toId("二")]]);
  await expect.poll(readTitles).toStrictEqual(["三", "一", "二"]);
});

it("keeps the order through a second press when the first did not become a click", async () => {
  sendPointer("pointerdown");
  await waitForPaint();
  show(["三", "一", "二"]);
  sendPointer("pointerup");
  await waitForPaint();
  sendPointer("pointerdown");
  // 1回目を離した後に並びを戻す時間（0.3秒）を過ぎても、2回目を押しているあいだは変えない。
  await new Promise((resolve) => {
    setTimeout(resolve, 400);
  });
  expect(readTitles()).toStrictEqual(["一", "二", "三"]);
  sendPointer("pointerup");
  await expect.poll(readTitles).toStrictEqual(["三", "一", "二"]);
});

it("removes a deleted file at once after a click", async () => {
  const point = findCenter(findRow("二"));
  await sendMouse("mousePressed", point);
  await sendMouse("mouseReleased", point);
  await vi.waitUntil(() => onSelectFile.mock.calls.length === 1);
  show(["一", "三"]);
  await waitForPaint();
  expect(readTitles()).toStrictEqual(["一", "三"]);
});

it("does not open anything when the pressed file is gone", async () => {
  const point = findCenter(findRow("二"));
  await sendMouse("mousePressed", point);
  show(["一", "三"]);
  await waitForPaint();
  await sendMouse("mouseReleased", point);
  await expect.poll(readTitles).toStrictEqual(["一", "三"]);
  expect(onSelectFile).not.toHaveBeenCalled();
});

it("opens the pressed search result, but not when its file is gone", async () => {
  const text = "りんごを買う";
  show(["一", "二", "三"], { text });
  await page.getByRole("searchbox").or(page.getByRole("textbox")).first().fill("りんご");
  await expect.poll(readPassages).toBe(3);
  const press = async (changed: readonly string[]) => {
    const found = page.getByRole("list", { name: "「二」の検索結果" }).getByRole("button");
    const point = findCenter(found.element());
    await sendMouse("mousePressed", point);
    show(changed, { text });
    await waitForPaint();
    expect(readPassages()).toBe(3);
    await sendMouse("mouseReleased", point);
    await expect.poll(readTitles).toStrictEqual(changed);
  };
  await press(["三", "一", "二"]);
  expect(onOpenLine.mock.calls).toStrictEqual([
    [{ diagramId: toId("二"), lineNumber: 1, words: ["りんご"] }],
  ]);
  await press(["三", "一"]);
  expect(onOpenLine).toHaveBeenCalledOnce();
});

it("keeps the pressed row in place even when a name above it gets longer", async () => {
  const point = findCenter(findRow("二"));
  await sendMouse("mousePressed", point);
  show(["一", "二", "三"], { title: (id) => `${"とても長い名前の".repeat(8)}${id}` });
  await waitForPaint();
  expect(findCenter(findRow("二"))).toStrictEqual(point);
  await sendMouse("mouseReleased", point);
  await expect.poll(() => onSelectFile.mock.calls).toStrictEqual([[toId("二")]]);
  await expect.poll(() => findCenter(findRow("二")).y).toBeGreaterThan(point.y);
});

it("follows the new order again after a row is dragged", async () => {
  const point = findCenter(findRow("二"));
  await sendMouse("mousePressed", point);
  findRow("二").dispatchEvent(
    new DragEvent("dragstart", { bubbles: true, dataTransfer: new DataTransfer() }),
  );
  show(["三", "一", "二"]);
  // ボタンを離していなくても、ドラッグが始まれば止めない。
  await expect.poll(readTitles).toStrictEqual(["三", "一", "二"]);
  await sendMouse("mouseReleased", point);
});

it("changes the order at once when nothing is pressed", async () => {
  show(["三", "一", "二"]);
  await waitForPaint();
  expect(readTitles()).toStrictEqual(["三", "一", "二"]);
});
