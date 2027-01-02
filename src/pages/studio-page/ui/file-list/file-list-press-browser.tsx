import { MantineProvider } from "@mantine/core";
import type { ComponentProps } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { cdp, page } from "vite-plus/test/browser/context";
import { FilesPanel } from "../files-panel";
import "@mantine/core/styles.css";
import "../studio-page.css";

type PanelProps = ComponentProps<typeof FilesPanel>;

const ignore = () => {};
const onSelectFile = vi.fn<(id: string) => void>();
let root: Root;
let container: HTMLElement;

/** 更新の新しい順に渡したファイルを、一覧に出す。 */
const show = (ids: readonly string[]) => {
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
    receivedFiles: new Map(),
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
          id,
          kind: "note",
          title: id,
          updatedAt: "2026-01-01T00:00:00.000Z",
        }))}
        onCreateFile={ignore}
        onDeleteFile={ignore}
        onDuplicateFile={ignore}
        onImportFile={async () => {}}
        onOpenLine={ignore}
        onOpenThread={ignore}
        onRenameFile={ignore}
        onSelectFile={onSelectFile}
      />
    </MantineProvider>,
  );
};

const readTitles = () =>
  [...document.querySelectorAll(".diagram-list-item p")].map((title) => title.textContent);

/** 画面に描き終わるまで待つ。並びが変わらないことを確かめる前に使う。 */
const waitForPaint = async () => {
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
};

const findCenter = (title: string) => {
  const row = page.getByRole("button", { name: new RegExp(`^ノート ?${title}`, "u") }).element();
  const { height, left, top, width } = row.getBoundingClientRect();
  // テストの画面は iframe の中にあり、縮めて出ることがある。
  const frame = window.frameElement?.getBoundingClientRect();
  const scale = (frame?.width ?? window.innerWidth) / window.innerWidth;
  return {
    x: (frame?.left ?? 0) + (left + width / 2) * scale,
    y: (frame?.top ?? 0) + (top + height / 2) * scale,
  };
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

beforeEach(async () => {
  localStorage.clear();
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
  const point = findCenter("二");
  await sendMouse("mousePressed", point);
  show(["三", "一", "二"]);
  await waitForPaint();
  expect(readTitles()).toStrictEqual(["一", "二", "三"]);
  await sendMouse("mouseReleased", point);
  await expect.poll(() => onSelectFile.mock.calls).toStrictEqual([["二"]]);
  await expect.poll(readTitles).toStrictEqual(["三", "一", "二"]);
});

it("opens the pressed file when the order changes between the release and the click", async () => {
  const point = findCenter("二");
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
  await expect.poll(() => onSelectFile.mock.calls).toStrictEqual([["二"]]);
  await expect.poll(readTitles).toStrictEqual(["三", "一", "二"]);
});

it("keeps the order through a second press right after the first", async () => {
  const point = findCenter("二");
  await sendMouse("mousePressed", point);
  show(["三", "一", "二"]);
  await sendMouse("mouseReleased", point);
  await sendMouse("mousePressed", point);
  await waitForPaint();
  expect(readTitles()).toStrictEqual(["一", "二", "三"]);
  await sendMouse("mouseReleased", point);
  await expect.poll(() => onSelectFile.mock.calls).toStrictEqual([["二"], ["二"]]);
  await expect.poll(readTitles).toStrictEqual(["三", "一", "二"]);
});

it("does not open anything when the pressed file is gone", async () => {
  const point = findCenter("二");
  await sendMouse("mousePressed", point);
  show(["一", "三"]);
  await waitForPaint();
  await sendMouse("mouseReleased", point);
  await expect.poll(readTitles).toStrictEqual(["一", "三"]);
  expect(onSelectFile).not.toHaveBeenCalled();
});

it("follows the new order again after a row is dragged", async () => {
  const point = findCenter("二");
  await sendMouse("mousePressed", point);
  const row = page.getByText("二", { exact: true }).element().closest(".diagram-list-row");
  row?.dispatchEvent(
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
