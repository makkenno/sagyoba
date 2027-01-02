import { expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { findCell, findInput, renderTable, selectRow } from "./table-harness";

const list = "名前\t状態\t数\n検索\t未着手\t10\n";

const find = (selector: string) => {
  const element = document.querySelector(selector);
  if (element === null) throw new Error(`${selector} がない`);
  return element;
};

it("keeps the add buttons next to where rows and columns appear", async () => {
  const columns = Array.from({ length: 12 }, (_, index) => `列${index + 1}`);
  const rows = Array.from({ length: 60 }, (_, index) => `行${index + 1}${"\t".repeat(11)}`);
  const { readSaved } = await renderTable(`${[columns.join("\t"), ...rows].join("\n")}\n`);
  const scroll = find(".table-scroll");
  // 下まで送らなくても、行を足すボタンは表の下端にある。
  const addRow = page.getByRole("button", { name: "行を追加" });
  const bottom = scroll.getBoundingClientRect().bottom;
  expect(bottom - addRow.element().getBoundingClientRect().bottom).toBeLessThan(30);
  // 足した行は、下端に残るボタンに隠れない。
  await userEvent.click(addRow);
  const input = page.getByRole("textbox", { name: "61行目の「列1」" });
  await expect.element(input).toHaveFocus();
  expect(input.element().getBoundingClientRect().bottom).toBeLessThanOrEqual(
    addRow.element().getBoundingClientRect().top,
  );
  await userEvent.keyboard("{Escape}");
  // 足した列が見える所まで送り、続けて足せる。
  const addColumn = page.getByRole("button", { name: "列を追加" });
  await userEvent.click(addColumn);
  await userEvent.keyboard("担当{Enter}");
  await expect.poll(readSaved).toContain("列12\t担当\n");
  // 長い表でも、「＋」の印は見えている所にある。
  const plus = find(".table-add-column svg").getBoundingClientRect();
  expect(plus.top).toBeGreaterThan(scroll.getBoundingClientRect().top);
  expect(plus.bottom).toBeLessThan(bottom);
  await expect
    .poll(() => addColumn.element().getBoundingClientRect().right)
    .toBeLessThanOrEqual(scroll.getBoundingClientRect().right);
});

it("keeps the add button in place while rows are selected", async () => {
  const rows = Array.from({ length: 60 }, (_, index) => `行${index + 1}\t`);
  await renderTable(`名前\t状態\n${rows.join("\n")}\n`);
  const readTop = () => find(".table-add-row").getBoundingClientRect().top;
  const before = readTop();
  await selectRow(1);
  await expect.element(page.getByRole("toolbar", { name: "選択中の行" })).toBeVisible();
  expect(readTop()).toBe(before);
  // 選んだ行の帯は「＋」に重ならず、終わりまで送れば、最後の行にも重ならない。
  const bar = find(".table-selection").getBoundingClientRect();
  expect(bar.bottom).toBeLessThanOrEqual(before);
  find(".table-scroll").scrollTo({ top: 99_999 });
  await expect
    .poll(() => findCell(60, 0).getBoundingClientRect().bottom)
    .toBeLessThanOrEqual(bar.top);
});

it("always shows the plus bars where a finger can press them", async () => {
  const { readSaved } = await renderTable(list);
  await page.viewport(400, 800);
  await userEvent.click(page.getByRole("button", { name: "列を追加" }));
  await userEvent.keyboard("担当{Escape}");
  await expect.poll(readSaved).toContain("名前\t状態\t数\t担当\n");
});

it("goes on writing with Tab, and adds a row after the last cell", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(findCell(1, 1));
  await userEvent.keyboard("{Tab}");
  await expect.element(findInput("1行目の「数」")).toHaveFocus();
  await userEvent.keyboard("0{Tab}");
  await expect.element(findInput("2行目の「名前」")).toHaveFocus();
  await userEvent.keyboard("画面{Tab}作業中{Tab}{Shift>}{Tab}{/Shift}！{Escape}");
  await expect.poll(readSaved).toBe("名前\t状態\t数\n検索\t未着手\t100\n画面\t作業中！\t\n");
  await expect.poll(() => document.activeElement).toBe(findCell(2, 1));
});

it("does not keep adding empty rows with Tab", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(findCell(1, 2));
  await userEvent.keyboard("{Tab}{Tab}{Tab}{Tab}");
  await expect.poll(() => document.activeElement).toBe(findCell(2, 2));
  expect(readSaved()).toBe(`${list}\t\t\n`);
});

it("does not add a row with the arrow key", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(findCell(1, 2));
  await userEvent.keyboard("{ArrowRight}");
  await expect.poll(() => document.activeElement).toBe(findCell(1, 2));
  expect(readSaved()).toBe(list);
});

it("moves from a column name to the cells", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(page.getByRole("button", { exact: true, name: "数" }));
  await userEvent.keyboard("値{Tab}");
  await expect.element(findInput("1行目の「名前」")).toHaveFocus();
  await expect.poll(readSaved).toContain("名前\t状態\t数値\n");
});
