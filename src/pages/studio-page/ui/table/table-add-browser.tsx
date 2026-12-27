import { expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { renderTable } from "./table-harness";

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
  await expect
    .poll(() => addColumn.element().getBoundingClientRect().right)
    .toBeLessThanOrEqual(scroll.getBoundingClientRect().right);
});

it("keeps the add button in place while rows are selected", async () => {
  const rows = Array.from({ length: 60 }, (_, index) => `行${index + 1}\t`);
  await renderTable(`名前\t状態\n${rows.join("\n")}\n`);
  const readTop = () => find(".table-add-row").getBoundingClientRect().top;
  const before = readTop();
  await userEvent.click(find(".table-row-number"));
  await expect.element(page.getByRole("toolbar", { name: "選択中の行" })).toBeVisible();
  expect(readTop()).toBe(before);
  // 選んだ行の帯は、行にも「行を追加」にも重ならない。
  const bar = find(".table-selection").getBoundingClientRect();
  expect(bar.top).toBeGreaterThanOrEqual(before);
  expect(bar.left).toBeGreaterThan(find(".table-add-row button").getBoundingClientRect().right);
});

it("puts the add buttons in the toolbar on a phone", async () => {
  const { readSaved } = await renderTable(list);
  await page.viewport(400, 800);
  const toolbar = page.elementLocator(find(".table-toolbar"));
  await expect.element(toolbar.getByRole("button", { name: "行を追加" })).toBeVisible();
  await expect.poll(() => document.querySelector(".table-add-row, .table-add-column")).toBeNull();
  await userEvent.click(toolbar.getByRole("button", { name: "列を追加" }));
  await userEvent.keyboard("担当{Enter}");
  await expect.poll(readSaved).toContain("名前\t状態\t数\t担当\n");
});
