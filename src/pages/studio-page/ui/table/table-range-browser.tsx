import { expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  findCell,
  findHandle,
  findInput,
  openColumn,
  readNames,
  renderTable,
  selectRow,
} from "./table-harness";

const list = "名前\t数\t済み\na\t1\ttrue\nb\t2\tfalse\nc\t3\ttrue\n";
const readRange = () =>
  [...document.querySelectorAll<HTMLElement>('[data-in-range="true"]')]
    .map(({ dataset }) => `${dataset.cellRow}${dataset.cellColumn}`)
    .join(" ");

function send(type: "copy" | "cut" | "paste", text = "") {
  const clipboardData = new DataTransfer();
  if (text !== "") clipboardData.setData("text/plain", text);
  const init = { bubbles: true, cancelable: true, clipboardData };
  document.activeElement?.dispatchEvent(new ClipboardEvent(type, init));
  return clipboardData;
}

it("selects cells by dragging, copies them, and empties them", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.dragAndDrop(findCell(1, 1), findCell(2, 2));
  await expect.poll(readRange).toBe("11 12 21 22");
  expect(document.querySelector("textarea")).toBeNull();
  const copied = send("copy");
  expect(copied.getData("text/plain")).toBe("1\ttrue\n2\tfalse");
  expect(copied.getData("text/html")).toContain("<td>2</td><td>false</td>");
  expect(readSaved()).toBe(list);
  await userEvent.keyboard("{Delete}");
  await expect.poll(readSaved).toBe("名前\t数\t済み\na\t\t\nb\t\t\nc\t3\ttrue\n");
  await expect.poll(readRange).toBe("11 12 21 22");
  await userEvent.keyboard("{Escape}");
  await expect.poll(readRange).toBe("");
  expect(document.activeElement).toBe(findCell(1, 1));
});

it("selects up to the cell pressed with Shift, keeping what was written", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(findCell(2, 0));
  await userEvent.keyboard("x");
  await userEvent.click(findCell(3, 1), { modifiers: ["Shift"] });
  // 行の名前が変わっても、選んだ所は外れない。
  await expect.poll(readSaved).toBe(list.replace("b\t2", "bx\t2"));
  await expect.poll(readRange).toBe("20 21 30 31");
  await userEvent.click(findCell(1, 1), { modifiers: ["Shift"] });
  await expect.poll(readRange).toBe("10 11 20 21");
  await userEvent.click(findCell(3, 0));
  await expect.poll(readRange).toBe("");
  await expect.element(findInput("3行目の「名前」")).toHaveFocus();
});

it("keeps the cells selected when their rows lose their names", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.dragAndDrop(findCell(1, 0), findCell(2, 1));
  await expect.poll(readRange).toBe("10 11 20 21");
  await userEvent.keyboard("{Backspace}");
  await expect.poll(readSaved).toBe("名前\t数\t済み\n\t\ttrue\n\t\tfalse\nc\t3\ttrue\n");
  await expect.poll(readRange).toBe("10 11 20 21");
  await expect.poll(() => document.activeElement).toBe(findCell(1, 0));
});

it("stretches with Shift and the arrow keys from the focused cell", async () => {
  await renderTable(list);
  await userEvent.click(findCell(2, 1));
  await userEvent.keyboard("{Escape}{Shift>}{ArrowDown}{ArrowDown}{ArrowLeft}{/Shift}");
  await expect.poll(readRange).toBe("20 21 30 31");
  await userEvent.keyboard("{Shift>}{ArrowUp}{ArrowUp}{/Shift}");
  await expect.poll(readRange).toBe("10 11 20 21");
  await userEvent.keyboard("{ArrowRight}");
  await expect.poll(readRange).toBe("");
  await expect.poll(() => document.activeElement).toBe(findCell(2, 2));
});

it("cuts cells, and pastes them from the top left of the selected ones", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.dragAndDrop(findCell(2, 1), findCell(1, 1));
  await expect.poll(readRange).toBe("11 21");
  const text = send("cut").getData("text/plain");
  expect(text).toBe("1\n2");
  await expect.poll(readSaved).toContain("a\t\ttrue\nb\t\tfalse\n");
  await expect.poll(() => findCell(2, 1).textContent).toBe("");
  await userEvent.dragAndDrop(findCell(3, 1), findCell(2, 1));
  await expect.poll(readRange).toBe("21 31");
  send("paste", "8\t\n9\t");
  await expect.poll(readSaved).toBe("名前\t数\t済み\na\t\ttrue\nb\t8\t\nc\t9\t\n");
});

it("leaves the rows that a filter hides", async () => {
  const { readSaved } = await renderTable(list);
  await openColumn("済み");
  await userEvent.click(page.getByRole("checkbox", { name: "チェックあり" }));
  await userEvent.keyboard("{Escape}");
  await expect.poll(readNames).toStrictEqual(["a", "c"]);
  await userEvent.dragAndDrop(findCell(1, 1), findCell(3, 1));
  await expect.poll(readRange).toBe("11 31");
  await userEvent.keyboard("{Delete}");
  await expect.poll(readSaved).toBe("名前\t数\t済み\na\t\ttrue\nb\t2\tfalse\nc\t\ttrue\n");
});

it("selects either rows or cells, and never deletes the rows of selected cells", async () => {
  const { readSaved } = await renderTable(list);
  await selectRow(3);
  await userEvent.dragAndDrop(findCell(1, 1), findCell(2, 1));
  await expect.poll(readRange).toBe("11 21");
  await expect.poll(() => document.querySelector(".table-selection")).toBeNull();
  await userEvent.keyboard("{Delete}");
  await expect.poll(readSaved).toBe("名前\t数\t済み\na\t\ttrue\nb\t\tfalse\nc\t3\ttrue\n");
  await userEvent.click(findHandle(3), { modifiers: ["ControlOrMeta"] });
  await expect.poll(readRange).toBe("");
});

it("still toggles a pressed checkbox, and does not when dragging over it", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.dragAndDrop(findCell(1, 2), findCell(2, 2));
  await expect.poll(readRange).toBe("12 22");
  expect(readSaved()).toBe(list);
  await userEvent.click(page.getByRole("checkbox", { name: "1行目の「済み」" }));
  await expect.poll(readSaved).toBe(list.replace("1\ttrue", "1\tfalse"));
  await expect.poll(readRange).toBe("");
});
