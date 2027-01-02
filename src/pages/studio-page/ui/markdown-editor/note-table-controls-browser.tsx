import { afterEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { readQuote, readShownSelection } from "../quotes/quotes";
import { cleanUp, find, render } from "./markdown-editor-test-view";

afterEach(cleanUp);

const table = "前\n\n| 名前 | 数 |\n| --- | --- |\n| りんご | 1 |\n| みかん | 2 |\n\n後\n";

const input = page.getByRole("textbox", { name: "セルの中身" });

async function choose(cell: string, handle: string, item: string) {
  await page.getByRole("cell", { exact: true, name: cell }).hover();
  await page.getByRole("button", { exact: true, name: handle }).click();
  await page.getByRole("menuitem", { name: item }).click();
}

it("adds rows and columns at the edges, and writes in the new cell", async () => {
  const { container, readSaved } = await render(table);
  await page.getByRole("cell", { name: "みかん" }).hover();
  await page.getByRole("button", { name: "行を追加" }).click();
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("ぶどう");
  await expect.poll(readSaved).toContain("| みかん | 2 |\n| ぶどう |  |\n\n後");

  await page.getByRole("cell", { exact: true, name: "2" }).hover();
  await page.getByRole("button", { name: "列を追加" }).click();
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("産地");
  await expect
    .poll(readSaved)
    .toContain("| 名前 | 数 | 産地 |\n| --- | --- | --- |\n| りんご | 1 |  |\n| みかん | 2 |  |");
  expect(container.querySelector(".note-table-source")).toBeNull();
});

it("leaves the table, without adding a row, with the right arrow key in the last cell", async () => {
  const { readSaved } = await render(table);
  await page.getByRole("cell", { exact: true, name: "2" }).click();
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}0");
  await expect.poll(readSaved).toContain("| みかん | 2 |\n0\n後");
});

it("takes back an added row with one undo", async () => {
  const { container, readSaved } = await render(table);
  await page.getByRole("cell", { name: "みかん" }).click();
  await page.getByRole("button", { name: "行を追加" }).click();
  await expect.poll(readSaved).toContain("|  |  |");
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("{ControlOrMeta>}z{/ControlOrMeta}");
  await expect.poll(readSaved).toBe(table);
  await userEvent.keyboard("{ControlOrMeta>}{Shift>}z{/Shift}{/ControlOrMeta}");
  await expect.poll(readSaved).toContain("|  |  |");
  expect(container.querySelector(".note-table-source")).toBeNull();
});

it.each([
  ["1行目の操作", "上に行を追加", "| --- | --- |\n|  |  |\n| りんご | 1 |"],
  ["1行目の操作", "下に行を追加", "| りんご | 1 |\n|  |  |\n| みかん | 2 |"],
  ["1行目の操作", "行を複製", "| りんご | 1 |\n| りんご | 1 |\n| みかん | 2 |"],
  ["1行目の操作", "行を削除", "| --- | --- |\n| みかん | 2 |\n\n後"],
  ["1列目の操作", "左に列を追加", "|  | 名前 | 数 |\n| --- | --- | --- |\n|  | りんご | 1 |"],
  ["1列目の操作", "右に列を追加", "| 名前 |  | 数 |\n| --- | --- | --- |\n| りんご |  | 1 |"],
  ["1列目の操作", "列を複製", "| 名前 | 名前 | 数 |\n| --- | --- | --- |"],
  ["1列目の操作", "列を削除", "| 数 |\n| --- |\n| 1 |\n| 2 |\n"],
])("changes the table from the menu: %s, %s", async (handle, item, after) => {
  const { readSaved } = await render(table);
  await choose("りんご", handle, item);
  await expect.poll(readSaved).toContain(after);
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("{ControlOrMeta>}z{/ControlOrMeta}");
  await expect.poll(readSaved).toBe(table);
});

it("aligns a column", async () => {
  const { readSaved } = await render(table);
  await page.getByRole("cell", { exact: true, name: "1" }).hover();
  await page.getByRole("button", { name: "2列目の操作" }).click();
  await page.getByRole("menuitem", { name: "右寄せ" }).click();
  await expect.poll(readSaved).toBe(table.replace("| --- | --- |", "| --- | --: |"));
});

it("keeps the header row", async () => {
  await render(table);
  await page.getByRole("columnheader", { name: "名前" }).hover();
  await page.getByRole("button", { name: "見出しの行の操作" }).click();
  await expect.element(page.getByRole("menuitem", { name: "下に行を追加" })).toBeVisible();
  expect(page.getByRole("menuitem").elements()).toHaveLength(1);
});

it("keeps the marks before the rows of a quoted table", async () => {
  const { readSaved } = await render("> | a |\n> | --- |\n> | b |\n");
  await choose("b", "1行目の操作", "下に行を追加");
  await expect.poll(readSaved).toBe("> | a |\n> | --- |\n> | b |\n> |  |\n");
});

it.each([
  ["前\n|\n", "{ArrowDown}", "!名前"],
  ["前\n|\n", "{ArrowRight}", "!名前"],
  ["| みかん | 2 |\n|\n", "{ArrowUp}", "!みかん"],
  ["| みかん | 2 |\n|\n", "{ArrowLeft}", "| 2! |"],
  ["| みかん | 2 |\n|\n", "{Backspace}", "| 2! |"],
])("enters the table with the keyboard: %j and %s", async (around, key, after) => {
  const { container, placeCaret, readSaved } = await render(table);
  placeCaret(table.replace(around.replace("|\n", "\n"), () => around));
  const marked = table.indexOf(around.replace(/\|\n$/u, "\n")) + around.length - 2;
  placeCaret(`${"x".repeat(marked)}|`);
  await userEvent.keyboard(key);
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("!");
  await expect.poll(readSaved).toContain(after);
  expect(container.querySelector(".note-table-source")).toBeNull();
});

it("leaves the table with the arrow keys", async () => {
  const { readMarked } = await render(table);
  await page.getByRole("cell", { name: "りんご" }).click();
  await userEvent.keyboard("{ArrowUp}{ArrowUp}");
  await expect.poll(readMarked).toContain("前\n|\n");
  await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}");
  await expect.poll(readMarked).toContain("| みかん | 2 |\n|\n後");
});

it("writes in the nearest cell when the edge of the table is pressed", async () => {
  const { container, readSaved } = await render(table);
  const cell = page.getByRole("cell", { exact: true, name: "2" }).element();
  const { bottom, right } = cell.getBoundingClientRect();
  const block = find(container, ".note-rendered");
  const box = block.getBoundingClientRect();
  await userEvent.click(block, {
    position: { x: right - box.left + 60, y: bottom - box.top - 4 },
  });
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("0");
  await expect.poll(readSaved).toContain("| みかん | 20 |");
  expect(container.querySelector(".note-table-source")).toBeNull();
});

/** 表の中の文を、ドラッグで選んだときと同じにする。 */
function drag(from: Element, start: number, to: Element, end: number) {
  const [first, last] = [from.firstChild, to.firstChild];
  if (first === null || last === null) throw new Error("文がありません。");
  from.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  document.getSelection()?.setBaseAndExtent(first, start, last, end);
  to.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  const pressed = from === to ? from : from.closest("table");
  pressed?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

it("keeps the table while text is selected, so that it can be commented on", async () => {
  const { container } = await render(table);
  const apple = page.getByRole("cell", { name: "りんご" }).element();
  drag(apple, 1, apple, 3);
  await expect.poll(() => readQuote(container)).toMatchObject({ quote: "んご" });
  expect(readShownSelection(container)).not.toBeUndefined();

  await userEvent.keyboard("{Escape}");
  await expect.poll(() => container.querySelector(".note-cell-input")).toBeNull();
  drag(
    page.getByRole("cell", { name: "りんご" }).element(),
    1,
    page.getByRole("cell", { name: "みかん" }).element(),
    2,
  );
  await expect.poll(() => readQuote(container)).toMatchObject({ quote: "りんご | 1 |\n| みかん" });
  expect(readShownSelection(container)).not.toBeUndefined();
  expect(container.querySelector(".note-table-source")).toBeNull();
});

it("keeps the typed text while a table is written by hand, until the caret leaves it", async () => {
  const { container, placeCaret, readSaved } = await render("\n後\n");
  placeCaret("|\n後\n");
  await userEvent.keyboard("| a | b |{Enter}| --- | --- |");
  await expect.poll(readSaved).toBe("| a | b |\n| --- | --- |\n後\n");
  expect(container.querySelectorAll(".note-table-source").length).toBeGreaterThan(0);
  expect(container.querySelector(".note-cell-input")).toBeNull();
});
