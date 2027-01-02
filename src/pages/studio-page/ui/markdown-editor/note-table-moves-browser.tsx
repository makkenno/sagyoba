import { afterEach, expect, it } from "vite-plus/test";
import { page, userEvent, type Locator } from "vite-plus/test/browser/context";
import { cleanUp, find, render } from "./markdown-editor-test-view";

afterEach(cleanUp);

const table =
  "前\n\n| 名前 | 数 | 色 |\n| --- | --: | --- |\n| りんご | 1 | 赤 |\n| みかん | 2 |\n| ぶどう | 3 | 紫 |\n\n後\n";
const input = page.getByRole("textbox", { name: "セルの中身" });
const findCell = (name: string) => page.getByRole("cell", { exact: true, name });

const header = page.getByRole("columnheader", { exact: true, name: "名前" });

/** cell に出た「⋮⋮」を、target の左上から見た targetPosition まで引く。 */
async function drag(
  cell: string,
  handle: string,
  target: Locator,
  targetPosition: { readonly x: number; readonly y: number },
) {
  await findCell(cell).hover();
  const button = page.getByRole("button", { exact: true, name: handle });
  await userEvent.dragAndDrop(button, target, { targetPosition });
}

it("moves a row by dragging its handle, and takes it back with one undo", async () => {
  const { container, placeCaret, readSaved } = await render(table);
  await drag("りんご", "1行目の操作", findCell("ぶどう"), { x: 5, y: 30 });
  const moved = table
    .replace("| りんご | 1 | 赤 |\n", "")
    .replace("紫 |\n", "紫 |\n| りんご | 1 | 赤 |\n");
  await expect.poll(readSaved).toBe(moved);
  // 離した後に届く click では、メニューを開かない。
  expect(page.getByRole("menuitem").elements()).toHaveLength(0);
  expect(container.querySelector(".table-controls-drop, .note-table-source")).toBeNull();
  // 見出しの行の上で離しても、そのすぐ下に入る。
  await drag("りんご", "3行目の操作", header, { x: 5, y: 2 });
  await expect.poll(readSaved).toBe(table);
  placeCaret("|");
  await userEvent.keyboard("{ControlOrMeta>}z{/ControlOrMeta}");
  await expect.poll(readSaved).toBe(moved);
});

it("moves a column with its cells and its alignment", async () => {
  const { readSaved } = await render(table);
  await drag("1", "2列目の操作", header, { x: 2, y: 5 });
  await expect
    .poll(readSaved)
    .toContain("| 数 | 名前 | 色 |\n| --: | --- | --- |\n| 1 | りんご | 赤 |\n| 2 | みかん |\n");
});

it("shows where the row goes, and stops with Escape", async () => {
  const { container, readSaved } = await render(table);
  await findCell("りんご").hover();
  const button = page.getByRole("button", { exact: true, name: "1行目の操作" }).element();
  const from = button.getBoundingClientRect();
  const { bottom } = find(container, "table").getBoundingClientRect();
  const fire = (type: string, clientY: number) => {
    const init = { bubbles: true, button: 0, clientX: from.left, clientY, pointerId: 1 };
    button.dispatchEvent(new PointerEvent(type, init));
  };
  // 作ったイベントのポインターは、捕まえられない。
  button.setPointerCapture = () => {};
  fire("pointerdown", from.top + 2);
  fire("pointermove", bottom - 2);
  await expect.poll(() => container.querySelector(".table-controls-drop")).not.toBeNull();
  const line = find(container, ".table-controls-drop").getBoundingClientRect();
  expect(Math.abs(line.top - bottom)).toBeLessThan(3);
  await userEvent.keyboard("{Escape}");
  await expect.poll(() => container.querySelector(".table-controls-drop")).toBeNull();
  fire("pointerup", bottom - 2);
  expect(readSaved()).toBe(table);
});

it("does not move the header row", async () => {
  const { readSaved } = await render(table);
  await userEvent.hover(header);
  const handle = page.getByRole("button", { name: "見出しの行の操作" });
  await userEvent.dragAndDrop(handle, findCell("ぶどう"));
  expect(readSaved()).toBe(table);
});

it.each([
  ["みかん", "2行目の操作", "上へ", "| みかん | 2 |\n| りんご | 1 | 赤 |\n"],
  ["みかん", "2行目の操作", "下へ", "| ぶどう | 3 | 紫 |\n| みかん | 2 |\n"],
  ["1", "2列目の操作", "左へ", "| 数 | 名前 | 色 |\n| --: | --- | --- |\n"],
  ["1", "2列目の操作", "右へ", "| 名前 | 色 | 数 |\n| --- | --- | --: |\n"],
])("moves from the menu: %s, %s, %s", async (cell, handle, item, after) => {
  const { readSaved } = await render(table);
  await findCell(cell).hover();
  await page.getByRole("button", { exact: true, name: handle }).click();
  await page.getByRole("menuitem", { exact: true, name: item }).click();
  await expect.poll(readSaved).toContain(after);
  await expect.element(input).toHaveFocus();
});

/** 表計算ソフトから写したものを貼り付ける。 */
function paste(text: string, html = "") {
  const clipboardData = new DataTransfer();
  clipboardData.setData("text/plain", text);
  if (html !== "") clipboardData.setData("text/html", html);
  const event = new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData });
  document.activeElement?.dispatchEvent(event);
}

it("pastes cells from the written cell, and adds the missing rows and columns", async () => {
  const { container, readSaved } = await render("> | a | b |\n> | --- | --- |\n> | c | d |\n");
  await findCell("d").click();
  await expect.element(input).toHaveFocus();
  paste('1\t"2\n|"\n3\t4\n');
  const after = String.raw`> | a | b |  |
> | --- | --- | --- |
> | c | 1 | 2 \| |
> |  | 3 | 4 |
`;
  await expect.poll(readSaved).toBe(after);
  await expect.element(input).toHaveValue("1");
  expect(container.querySelector(".note-table-source")).toBeNull();
  await userEvent.keyboard("{ControlOrMeta>}z{/ControlOrMeta}");
  await expect.poll(readSaved).toBe("> | a | b |\n> | --- | --- |\n> | c | d |\n");
});

it("pastes over the header and the rows below it", async () => {
  const { readSaved } = await render("| a | b |\n| --- | --- |\n| c | d |\n");
  await page.getByRole("columnheader", { name: "a" }).click();
  await expect.element(input).toHaveFocus();
  paste("x\ty\n1\t2\n");
  await expect.poll(readSaved).toBe("| x | y |\n| --- | --- |\n| 1 | 2 |\n");
});

it("makes a table from cells pasted on an empty line", async () => {
  const { container, placeCaret, readSaved } = await render("前\n\n後\n");
  placeCaret("前\n|\n後\n");
  paste("品\t数\nりんご\t1\n");
  await expect.poll(readSaved).toBe("前\n\n| 品 | 数 |\n| --- | --- |\n| りんご | 1 |\n\n後\n");
  await expect.poll(() => container.querySelector(".note-table")).not.toBeNull();
  expect(container.querySelector(".note-table-source")).toBeNull();
});

it.each([
  ["|\n", "\tif (a) {\n\t\tb();\n\t}"],
  ["前|\n", "a\tb\n1\t2"],
  ["```\n|\n```\n", "a\tb\n1\t2"],
])("pastes as text in %j: %j", async (marked, text) => {
  const { placeCaret, readSaved } = await render(marked.replace("|", ""));
  placeCaret(marked);
  paste(text);
  await expect.poll(readSaved).toContain(text);
  expect(readSaved()).not.toContain("---");
});
