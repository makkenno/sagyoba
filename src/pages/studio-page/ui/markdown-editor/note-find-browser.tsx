import { afterEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { cleanUp, find, render } from "./markdown-editor-test-view";

afterEach(cleanUp);

const findKeys = "{ControlOrMeta>}f{/ControlOrMeta}";
const filler = Array.from({ length: 200 }, (_, index) => `${index + 1}行目の文\n\n`).join("");
const input = page.getByRole("textbox", { name: "ノートの中を検索" });

/** 見つけた所が、スクロールして見えているか。 */
function isInView(container: HTMLElement, element: Element | Range | undefined): boolean {
  if (element === undefined) return false;
  const shown = find(container, ".cm-scroller").getBoundingClientRect();
  const { bottom, height, top } = element.getBoundingClientRect();
  return height > 0 && top >= shown.top && bottom <= shown.bottom;
}

function readCurrent(container: HTMLElement) {
  return container.querySelector(".note-found-current") ?? undefined;
}

function readHighlighted(name: string) {
  return [...(CSS.highlights.get(name) ?? [])].filter((range) => range instanceof Range);
}

/** スクロールが続けて動くあいだ待つ。途中で一度だけ見えたものを、見えているとみなさない。 */
async function waitFrames(count: number): Promise<void> {
  await new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });
  if (count > 1) await waitFrames(count - 1);
}

async function isCellInView(container: HTMLElement, shown: string) {
  await expect.element(page.getByText(shown)).toBeVisible();
  await waitFrames(6);
  return isInView(container, readCell());
}

function readCell() {
  return readHighlighted("note-found-current").at(0);
}

it("finds words far below the screen, and moves to the next and the previous one", async () => {
  const { container, readMarked } = await render(
    `# はじめ\n\nりんご\n\n${filler}ここにRINGOとりんご\n\n${filler}おわりのringo\n`,
  );
  await userEvent.keyboard(findKeys);
  await expect.element(input).toHaveFocus();
  await userEvent.fill(input, "ringo");
  await expect.element(page.getByText("1 / 2")).toBeVisible();
  await expect.poll(() => isInView(container, readCurrent(container))).toBe(true);
  expect(readCurrent(container)?.textContent).toBe("RINGO");

  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByText("2 / 2")).toBeVisible();
  await expect.poll(() => readCurrent(container)?.textContent).toBe("ringo");
  await expect.poll(() => isInView(container, readCurrent(container))).toBe(true);
  // 最後の次は最初に、最初の前は最後に移る。
  await page.getByRole("button", { name: "次の一致" }).click();
  await expect.element(page.getByText("1 / 2")).toBeVisible();
  await userEvent.click(input);
  await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
  await expect.element(page.getByText("2 / 2")).toBeVisible();

  await userEvent.keyboard("{Escape}");
  await expect.element(input).not.toBeInTheDocument();
  expect(container.querySelector(".note-found")).toBeNull();
  expect(readMarked()).toMatch(/おわりのringo\|\n$/u);
});

it("starts with the selected words, and says when there is no match", async () => {
  const { container, placeCaret } = await render("一つ目の文\n\n二つ目の文\n");
  placeCaret("|一つ目の文\n\n二つ目の文\n");
  await userEvent.keyboard("{Shift>}{ArrowRight}{ArrowRight}{/Shift}");
  await userEvent.keyboard(findKeys);
  await expect.element(input).toHaveValue("一つ");
  await expect.element(page.getByText("1 / 1")).toBeVisible();
  await userEvent.fill(input, "三つ目");
  await expect.element(page.getByText("見つかりません")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "次の一致" })).toBeDisabled();
  expect(container.querySelector(".note-found")).toBeNull();
});

it("shows the words in a cell far down a table, and keeps the file as it is", async () => {
  const rows = Array.from({ length: 80 }, (_, index) => `| ${index + 1}番 | 値 |`).join("\n");
  const text = `前\n\n| 名前 | 数 |\n| --- | --- |\n${rows}\n| **みかん**とみかん | 9 |\n\n後\n`;
  const { container, readSaved } = await render(text);
  await userEvent.keyboard(findKeys);
  await userEvent.fill(input, "みかん");
  await expect.element(page.getByText("1 / 2")).toBeVisible();
  await expect.poll(() => readHighlighted("note-found")).toHaveLength(2);
  await expect.poll(() => isInView(container, readCell())).toBe(true);
  expect(readCell()?.startContainer.parentElement?.tagName).toBe("STRONG");
  await userEvent.keyboard("{Enter}");
  await expect.poll(() => readCell()?.startContainer.parentElement?.tagName).toBe("TD");
  // 表は、選んだときの見た目にも、Markdown の文にもしない。
  expect(find(container, ".note-table").dataset.selected).toBe("false");
  await page.getByRole("button", { name: "検索を閉じる" }).click();
  await expect.poll(() => readHighlighted("note-found")).toHaveLength(0);
  expect(readSaved()).toBe(text);
});

it("moves between cells at both ends of a long table that is already on the screen", async () => {
  const rows = Array.from({ length: 80 }, (_, index) => `| ${index + 1}番 | 値 |`).join("\n");
  const { container } = await render(
    `| 名前 | 数 |\n| --- | --- |\n| みかん | 1 |\n${rows}\n| みかん | 9 |\n`,
  );
  await userEvent.keyboard(findKeys);
  await userEvent.fill(input, "みかん");
  expect(await isCellInView(container, "1 / 2")).toBe(true);
  await userEvent.keyboard("{Enter}");
  expect(await isCellInView(container, "2 / 2")).toBe(true);
  await userEvent.keyboard("{Enter}");
  expect(await isCellInView(container, "1 / 2")).toBe(true);
  await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
  expect(await isCellInView(container, "2 / 2")).toBe(true);
});

it.each(["みかん", "|"])("does not write to a table when the search ends at %s", async (words) => {
  const text = "前\n\n| 名前 | 数 |\n| --- | --- |\n| みかん |\n\n後\n";
  const { container, readSaved } = await render(text);
  await userEvent.keyboard(findKeys);
  await userEvent.fill(input, words);
  await expect.element(page.getByText(/^1 \/ /u)).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(input).not.toBeInTheDocument();
  await userEvent.keyboard("x");
  await waitFrames(6);
  expect(readSaved()).toBe(text);
  expect(container.querySelector(".note-cell-input")).toBeNull();
});

it("does not add cells to a short row when Tab moves from the search to the note", async () => {
  const text = "前\n\n| 名前 | 数 |\n| --- | --- |\n| みかん |\n\n後\n";
  const { container, readSaved } = await render(text);
  await userEvent.keyboard(findKeys);
  await userEvent.fill(input, "みかん");
  await expect.element(page.getByText("1 / 1")).toBeVisible();
  find(container, ".cm-content").focus();
  await expect.element(page.getByRole("textbox", { name: "セルの中身" })).toHaveFocus();
  await waitFrames(6);
  expect(readSaved()).toBe(text);
  await userEvent.keyboard("{ArrowRight}!{Tab}5");
  await expect.poll(readSaved).toBe(text.replace("| みかん |", "| みかん! | 5 |"));
});

it("shows the source of a diagram and a link when the words are only there", async () => {
  const { container } = await render(
    `${filler}[名前](order.mmd)\n\n\`\`\`mermaid\nflowchart LR\n  order --> pay\n\`\`\`\n`,
  );
  await userEvent.keyboard(findKeys);
  await userEvent.fill(input, "order");
  await expect.element(page.getByText("1 / 2")).toBeVisible();
  await expect.poll(() => readCurrent(container)?.textContent).toBe("order");
  await expect.poll(() => isInView(container, readCurrent(container))).toBe(true);
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByText("2 / 2")).toBeVisible();
  await expect
    .poll(() => readCurrent(container)?.closest(".cm-line")?.textContent)
    .toBe("  order --> pay");
});

it("keeps counting when the file changes, and leaves other text fields to the browser", async () => {
  const { container, replaceOutside } = await render("りんご\n");
  await userEvent.keyboard(findKeys);
  await userEvent.fill(input, "りんご");
  await expect.element(page.getByText("1 / 1")).toBeVisible();
  replaceOutside("りんご\n\nりんご\n");
  await expect.element(page.getByText("1 / 2")).toBeVisible();
  await userEvent.keyboard("{Escape}");

  const other = document.createElement("input");
  container.append(other);
  other.focus();
  await userEvent.keyboard(findKeys);
  await expect.element(input).not.toBeInTheDocument();
});
