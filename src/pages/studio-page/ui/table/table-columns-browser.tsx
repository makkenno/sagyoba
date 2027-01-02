import { expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { findCell, findInput, openColumn, readNames, renderTable } from "./table-harness";

const list = "名前\t状態\t数\n検索\t未着手\t10\n画面\t作業中\t2\n公開\t未着手\t\n";

it("adds, renames, and removes a column", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(page.getByRole("button", { name: "列を追加" }));
  // 仮の名前は、打つとそのまま書き換わる。
  await expect.element(findInput("4列目の名前")).toHaveValue("列 4");
  await userEvent.keyboard("担当");
  // Enter でなく、外を押しても決まる。
  await userEvent.click(findCell(1, 0));
  await expect.poll(readSaved).toContain("名前\t状態\t数\t担当\n");
  await expect.element(findInput("1行目の「名前」")).toHaveFocus();
  await userEvent.click(page.getByRole("button", { exact: true, name: "数" }));
  await userEvent.keyboard("の合計{Enter}");
  await expect.poll(readSaved).toContain("名前\t状態\t数の合計\t担当\n");
  await expect.element(findInput("1行目の「数の合計」")).toHaveFocus();
  await openColumn("数の合計");
  await userEvent.click(page.getByRole("button", { name: "列を削除" }));
  await expect.poll(readSaved).toContain("名前\t状態\t担当\n検索\t未着手\n");
});

it("keeps the old name when a column name is cleared", async () => {
  const { readSaved } = await renderTable(list);
  await userEvent.click(page.getByRole("button", { exact: true, name: "状態" }));
  await userEvent.clear(findInput("2列目の名前"));
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("button", { exact: true, name: "状態" })).toHaveFocus();
  expect(readSaved()).toBe(list);
});

it("adds columns on both sides of a column, and duplicates it", async () => {
  const { readSaved } = await renderTable(list);
  await openColumn("名前");
  // 1列目は行の名前なので、その前には足せない。
  expect(page.getByRole("button", { name: "左に列を追加" }).elements()).toHaveLength(0);
  await userEvent.click(page.getByRole("button", { name: "右に列を追加" }));
  await expect.element(findInput("2列目の名前")).toHaveFocus();
  await userEvent.keyboard("担当{Escape}");
  await expect.poll(readSaved).toContain("名前\t担当\t状態\t数\n検索\t\t未着手\t10\n");
  await openColumn("数");
  await userEvent.click(page.getByRole("button", { name: "列を複製" }));
  await userEvent.keyboard("{Escape}");
  await expect.poll(readSaved).toContain("担当\t状態\t数\t数 (2)\n検索\t\t未着手\t10\t10\n");
});

const findHeader = (name: string) => page.getByRole("columnheader", { exact: true, name });
const moved = "名前\t数\t状態\n検索\t10\t未着手\n画面\t2\t作業中\n公開\t\t未着手\n";

it("moves a column with its cells by dragging its name", async () => {
  const { readSaved } = await renderTable(list);
  // 右半分で離すと後ろに、左半分で離すと前に入る。
  await userEvent.dragAndDrop(findHeader("状態"), findHeader("数"), {
    targetPosition: { x: 90, y: 15 },
  });
  await expect.poll(readSaved).toBe(moved);
  // 1列目は行の名前なので、その前で離しても、すぐ後ろに入る。
  await userEvent.dragAndDrop(findHeader("状態"), findHeader("名前"), {
    targetPosition: { x: 5, y: 15 },
  });
  await expect.poll(readSaved).toBe(list);
  await userEvent.dragAndDrop(findHeader("名前"), findHeader("数"));
  expect(readSaved()).toBe(list);
  expect(document.querySelector("[data-drop-side], [data-dragged=true]")).toBeNull();
});

it("moves a column from its menu, and keeps the filter on it", async () => {
  const { readSaved } = await renderTable(list);
  await openColumn("状態");
  await expect.element(page.getByRole("button", { exact: true, name: "左へ" })).toBeDisabled();
  await userEvent.click(page.getByRole("checkbox", { name: "未着手" }));
  await userEvent.click(page.getByRole("button", { exact: true, name: "右へ" }));
  await expect.poll(readSaved).toBe(moved);
  await expect.poll(readNames).toStrictEqual(["検索", "公開"]);
  await openColumn("名前");
  await expect.element(page.getByRole("button", { name: "右に列を追加" })).toBeVisible();
  expect(page.getByRole("button", { exact: true, name: "右へ" }).elements()).toHaveLength(0);
});
