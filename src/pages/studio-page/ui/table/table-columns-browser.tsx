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
  await userEvent.dragAndDrop(findHeader("状態"), findHeader("名前"), {
    targetPosition: { x: 5, y: 15 },
  });
  await expect.poll(readSaved).toContain("状態\t名前\t数\n未着手\t検索\t10\n");
  expect(document.querySelector("[data-drop-side], [data-dragged=true]")).toBeNull();
});

it("moves a column from its menu, and keeps the filter on it", async () => {
  const { readSaved } = await renderTable(list);
  await openColumn("状態");
  await userEvent.click(page.getByRole("checkbox", { name: "未着手" }));
  await userEvent.click(page.getByRole("button", { exact: true, name: "右へ" }));
  await expect.poll(readSaved).toBe(moved);
  await expect.poll(readNames).toStrictEqual(["検索", "公開"]);
  await openColumn("名前");
  await expect.element(page.getByRole("button", { exact: true, name: "左へ" })).toBeDisabled();
});

const pins = () => document.querySelectorAll(".table-row-pins").length;

it("puts a column of checkboxes first, and keeps the names and the comments of the rows", async () => {
  const log = JSON.stringify({ by: "user", id: "c1", on: "画面", text: "急ぎ" });
  const { readSaved, start } = await renderTable("名前\t済み\n検索\ttrue\n画面\tfalse\n", log);
  await expect.poll(pins).toBe(1);
  await userEvent.dragAndDrop(findHeader("名前"), findHeader("済み"), {
    targetPosition: { x: 90, y: 15 },
  });
  await expect.poll(readSaved).toBe("済み\t名前\ntrue\t検索\nfalse\t画面\n");
  expect(pins()).toBe(1);
  const box = page.getByRole("checkbox", { name: "2行目の「済み」" });
  await userEvent.click(box);
  await expect.element(box).toBeChecked();
  expect(pins()).toBe(1);
  await userEvent.click(page.getByRole("button", { name: "「検索」にコメントする" }));
  await userEvent.keyboard("これ{Enter}");
  await expect.poll(() => start.mock.calls.length).toBeGreaterThan(0);
  expect(JSON.stringify(start.mock.calls[0])).toContain("検索");
  // 行の名前になる列の名前を変えても、行の名前のまま。
  await userEvent.click(page.getByRole("button", { exact: true, name: "名前" }));
  await userEvent.keyboard("{ControlOrMeta>}a{/ControlOrMeta}題名{Escape}");
  await expect.poll(readSaved).toContain("済み\t題名\n");
  expect(pins()).toBe(1);
  // 前に列を足しても同じ。
  await openColumn("済み");
  await userEvent.click(page.getByRole("button", { name: "左に列を追加" }));
  await userEvent.keyboard("{Escape}");
  await expect.poll(readSaved).toContain("列 3\t済み\t題名\n");
  expect(pins()).toBe(1);
});
