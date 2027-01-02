import { afterEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { readQuote, readShownSelection } from "../quotes/quotes";
import { cleanUp, render } from "./markdown-editor-test-view";

afterEach(cleanUp);

const table =
  "前\n\n| 名前 | 数 | 色 |\n| --- | --- | --- |\n| りんご | 1 | 赤 |\n| みかん | 2 | 橙 |\n| ぶどう | 3 | 紫 |\n\n後\n";
const input = page.getByRole("textbox", { name: "セルの中身" });
const findCell = (name: string) => page.getByRole("cell", { exact: true, name });
const readRange = () =>
  [...document.querySelectorAll("[data-in-range]")].map(({ textContent }) => textContent).join(" ");

/** コピーか切り取りをして、写ったものを読む。 */
function copy(type: "copy" | "cut") {
  const clipboardData = new DataTransfer();
  const init = { bubbles: true, cancelable: true, clipboardData };
  document.activeElement?.dispatchEvent(new ClipboardEvent(type, init));
  return { html: clipboardData.getData("text/html"), text: clipboardData.getData("text/plain") };
}

function paste(text: string) {
  const clipboardData = new DataTransfer();
  clipboardData.setData("text/plain", text);
  const init = { bubbles: true, cancelable: true, clipboardData };
  document.activeElement?.dispatchEvent(new ClipboardEvent("paste", init));
}

it("selects cells by dragging, copies them, and clears them with one undo", async () => {
  const { readSaved } = await render(table);
  await userEvent.dragAndDrop(findCell("1"), findCell("橙"));
  await expect.poll(readRange).toBe("1 赤 2 橙");
  await expect.element(input).not.toBeInTheDocument();
  expect(document.querySelector(".cm-cursorLayer")?.checkVisibility()).toBe(false);
  expect(copy("copy")).toEqual({
    html: "<table><tr><td>1</td><td>赤</td></tr><tr><td>2</td><td>橙</td></tr></table>",
    text: "1\t赤\n2\t橙",
  });
  expect(readSaved()).toBe(table);

  await userEvent.keyboard("{Delete}");
  const cleared = table.replace("| 1 | 赤 |", "|  |  |").replace("| 2 | 橙 |", "|  |  |");
  await expect.poll(readSaved).toBe(cleared);
  await expect.poll(() => document.querySelectorAll("[data-in-range]")).toHaveLength(4);
  await userEvent.keyboard("{ControlOrMeta>}z{/ControlOrMeta}");
  await expect.poll(readSaved).toBe(table);
  await expect.poll(readRange).toBe("1 赤 2 橙");
});

it("selects up to the cell pressed with Shift, and writes in a cell pressed without it", async () => {
  const { readSaved } = await render(table);
  await findCell("2").click();
  await expect.element(input).toHaveFocus();
  await userEvent.click(page.getByRole("columnheader", { name: "名前" }), { modifiers: ["Shift"] });
  await expect.poll(readRange).toBe("名前 数 りんご 1 みかん 2");
  // 選び始めたセルは変わらない。
  await userEvent.click(findCell("紫"), { modifiers: ["Shift"] });
  await expect.poll(readRange).toBe("2 橙 3 紫");
  await findCell("りんご").click();
  await expect.element(input).toHaveFocus();
  await expect.poll(readRange).toBe("");
  await userEvent.keyboard("{ControlOrMeta>}a{/ControlOrMeta}x");
  await expect.poll(readSaved).toBe(table.replace("りんご", "x"));
});

it("stretches with Shift and the arrow keys", async () => {
  await render(table);
  await userEvent.dragAndDrop(findCell("1"), findCell("2"));
  await expect.poll(readRange).toBe("1 2");
  await userEvent.keyboard("{Shift>}{ArrowRight}{ArrowRight}{ArrowDown}{/Shift}");
  await expect.poll(readRange).toBe("1 赤 2 橙 3 紫");
  await userEvent.keyboard("{Shift>}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowLeft}{/Shift}");
  await expect.poll(readRange).toBe("数 1");
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("1");
});

it("does not break the table with other keys", async () => {
  const { container, readSaved } = await render(table);
  await userEvent.dragAndDrop(findCell("りんご"), findCell("2"));
  await expect.poll(readRange).toBe("りんご 1 みかん 2");
  await userEvent.keyboard("xあ{ControlOrMeta>}b{/ControlOrMeta}");
  await expect.poll(readRange).toBe("りんご 1 みかん 2");
  expect(readSaved()).toBe(table);
  await userEvent.keyboard("{Escape}");
  await expect.poll(readRange).toBe("");
  expect(container.querySelector(".note-table-source, .note-cell-input")).toBeNull();
  await userEvent.keyboard("y");
  await expect.poll(readSaved).toBe(table.replace("紫 |\n", "紫 |\ny"));
});

it("cuts cells, and pastes them from the top left of the selected ones", async () => {
  const { readSaved } = await render(table);
  await userEvent.dragAndDrop(findCell("2"), findCell("りんご"));
  await expect.poll(readRange).toBe("りんご 1 みかん 2");
  const { text } = copy("cut");
  await expect.poll(readSaved).toContain("|  |  | 赤 |\n|  |  | 橙 |\n");
  await userEvent.dragAndDrop(findCell("紫"), findCell("3"));
  await expect.poll(readRange).toBe("3 紫");
  paste(text);
  await expect
    .poll(readSaved)
    .toContain("|  |  | 赤 |\n|  |  | 橙 |\n| ぶどう | りんご | 1 |\n|  | みかん | 2 |\n");
});

it("changes the table from the menu while cells are selected", async () => {
  const { readSaved } = await render(table);
  await userEvent.dragAndDrop(findCell("1"), findCell("橙"));
  await expect.poll(readRange).toBe("1 赤 2 橙");
  await findCell("ぶどう").hover();
  await page.getByRole("button", { exact: true, name: "3行目の操作" }).click();
  await page.getByRole("menuitem", { name: "行を削除" }).click();
  await expect.poll(readSaved).toBe(table.replace("| ぶどう | 3 | 紫 |\n", ""));
});

it("comments on the selected cells", async () => {
  const { container } = await render(table);
  await userEvent.dragAndDrop(findCell("1"), findCell("橙"));
  await expect.poll(readRange).toBe("1 赤 2 橙");
  expect(readQuote(container)).toMatchObject({ quote: "1 | 赤 |\n| みかん | 2 | 橙" });
  const { bottom } = findCell("橙").element().getBoundingClientRect();
  expect(readShownSelection(container)?.bottom).toBe(bottom);
});

it("keeps a short row and a table in a quote as they are", async () => {
  const quoted = "> | a | b | c |\n> | --- | --- | --- |\n> | d |\n> | e | f | g |\n";
  const { readSaved } = await render(quoted);
  await userEvent.dragAndDrop(findCell("d"), findCell("f"));
  await expect.poll(() => document.querySelectorAll("[data-in-range]")).toHaveLength(4);
  expect(copy("copy").text).toBe("d\t\ne\tf");
  await userEvent.keyboard("{Backspace}");
  await expect
    .poll(readSaved)
    .toBe(quoted.replace("| d |", "|  |").replace("| e | f |", "|  |  |"));
});
