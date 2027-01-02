import { MantineProvider } from "@mantine/core";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { markdownTemplate } from "../../../../entities/flowchart";
import { KanbanBoard } from "../kanban/kanban-board";
import { MarkdownEditor } from "../markdown-editor/markdown-editor";
import { NoteTestContexts } from "../markdown-editor/note-test-contexts";
import { ScrapView } from "../scrap/scrap-view";
import { RequestedLineContext } from "./requested-line-context";
import "@mantine/core/styles.css";
import "../studio-page.css";

let cleanup = () => {};
afterEach(() => {
  cleanup();
});

const ignore = async () => {};
const cannotOpen = () => false;
const toDocument = (text: string) => ({ ...markdownTemplate, text, title: "記録" });
const toNote = (text: string) => (
  <MarkdownEditor document={toDocument(text)} onChangeText={ignore} onOpenFile={cannotOpen} />
);
const toBoard = (text: string) => (
  <KanbanBoard document={toDocument(text)} onEdit={ignore} onOpenFile={cannotOpen} />
);
const toScrap = (text: string) => (
  <ScrapView document={toDocument(text)} onEdit={ignore} onOpenFile={cannotOpen} />
);

/** ファイルを開くのと同時に、words のある行を見せる。 */
async function render(text: string, words: string, toView: (text: string) => ReactNode) {
  await page.viewport(1200, 800);
  const container = document.createElement("div");
  container.style.cssText = "display:grid;height:700px;width:1000px";
  document.body.append(container);
  const root = createRoot(container);
  const show = (wanted: string) => {
    const lineNumber = text.split("\n").findIndex((line) => line.includes(wanted)) + 1;
    root.render(
      <MantineProvider>
        <NoteTestContexts openFile={cannotOpen}>
          <RequestedLineContext value={{ diagramId: "a", lineNumber, words: [wanted] }}>
            {toView(text)}
          </RequestedLineContext>
        </NoteTestContexts>
      </MantineProvider>,
    );
  };
  show(words);
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  return { container, show };
}

/** 色を付けているあいだの要素。 */
function findColored(container: HTMLElement): HTMLElement | undefined {
  const animation = container
    .getAnimations({ subtree: true })
    .find(({ id, playState }) => id === "requested-line" && playState === "running");
  const target = animation?.effect instanceof KeyframeEffect ? animation.effect.target : undefined;
  return target instanceof HTMLElement ? target : undefined;
}

/** 色の付いた要素が words を含み、画面に入っているか。 */
function isShown(container: HTMLElement, words: string): boolean {
  const colored = findColored(container);
  if (colored?.textContent.includes(words) !== true) return false;
  const { bottom, left, right, top } = colored.getBoundingClientRect();
  const frame = container.getBoundingClientRect();
  const isInside = top >= frame.top && bottom <= frame.bottom;
  return isInside && left >= frame.left && right <= frame.right;
}

const filler = Array.from({ length: 200 }, (_, index) => `${index + 1}行目の文\n\n`).join("");

it("shows a line far down a note when it opens, and another one later", async () => {
  const text = `# 記録\n\nりんご\n\n${filler}**みかん**の話\n\n${filler}`;
  const { container, show } = await render(text, "みかん", toNote);
  await expect.poll(() => isShown(container, "みかんの話")).toBe(true);
  expect(findColored(container)?.textContent).toBe("みかんの話");
  show("りんご");
  await expect.poll(() => isShown(container, "りんご")).toBe(true);
  await expect.poll(() => findColored(container), { timeout: 5000 }).toBeUndefined();
});

it("shows only the row of a long table, and the whole diagram", async () => {
  const rows = Array.from({ length: 80 }, (_, index) => `| ${index + 1}番 | 値 |\n`).join("");
  const text = `${filler}| 名前 | 数 |\n| --- | --- |\n${rows}| みかん | 9 |\n${rows}\n${filler}\`\`\`mermaid\nflowchart LR\n  order[注文] --> pay\n\`\`\`\n\n${filler}`;
  const { container, show } = await render(text, "みかん", toNote);
  await expect.poll(() => isShown(container, "みかん")).toBe(true);
  expect(findColored(container)?.tagName).toBe("TR");
  show("order[注文]");
  await expect.poll(() => findColored(container)?.dataset.widget, { timeout: 5000 }).toBeDefined();
  expect(findColored(container)?.tagName).not.toBe("TR");
});

it("shows a card far down a column on the right, also when the filter hides it", async () => {
  const cards = Array.from({ length: 40 }, (_, index) => `- [ ] カード${index + 1}\n`).join("");
  const columns = ["一", "二", "三", "四", "五"]
    .map((name) => `## ${name}\n\n${cards.replaceAll("カード", `${name}の`)}\n`)
    .join("");
  const text = `# 記録\n\n${columns}## 終わり\n\n${cards}- [ ] みかん\n  甘い\n${cards.replaceAll("カード", "後")}`;
  const { container, show } = await render(text, "甘い", toBoard);
  await expect.poll(() => isShown(container, "みかん")).toBe(true);
  expect(findColored(container)?.dataset.cardId).toBe("みかん#0");

  const filter = page.getByRole("textbox", { name: "カードを絞り込む" });
  await filter.fill("みかん");
  await expect.element(page.getByText("一の30")).not.toBeInTheDocument();
  // 見えているカードなら、絞り込みは残す。
  show("甘い");
  await expect.poll(() => isShown(container, "みかん")).toBe(true);
  await expect.element(filter).toHaveValue("みかん");
  show("一の30");
  await expect.poll(() => isShown(container, "一の30")).toBe(true);
  await expect.element(filter).toHaveValue("");
  show("## 終わり");
  await expect.poll(() => isShown(container, "終わり")).toBe(true);
});

it("shows an old post of a scrap instead of the newest one", async () => {
  const posts = Array.from(
    { length: 50 },
    (_, index) => `## 2026-01-10 10:${index + 10}\n\n${index + 1}番の投稿\n\n`,
  ).join("");
  const text = `# 記録\n\nはじめに\n\n${posts}`;
  const { container, show } = await render(text, "20番の投稿", toScrap);
  await expect.poll(() => isShown(container, "20番の投稿")).toBe(true);
  show("はじめに");
  await expect.poll(() => isShown(container, "はじめに")).toBe(true);
});
