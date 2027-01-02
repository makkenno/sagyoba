import { expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { tableTemplate, type DiffDocument } from "../../../../entities/flowchart";
import { DiffDocumentView } from "../diff-document/diff-document-view";
import { TableView } from "../table/table-view";
import {
  answers,
  common,
  countTo,
  findColored,
  isShown,
  renderRequested,
  waitForPaint,
} from "./requested-line-harness";

const ignore = async () => {};
const toTable = (text: string) => (
  <TableView answers={answers} document={{ ...tableTemplate, text }} onEdit={ignore} />
);
const diffs = new Map<string, DiffDocument>();
const toDiff = (text: string) => {
  const document = diffs.get(text) ?? { ...common, text, type: "diff" };
  diffs.set(text, document);
  return <DiffDocumentView document={document} />;
};

const tableText = `名前\t状態\n${countTo(900)
  .map((number) => `品物${number}番\t${number % 2 === 0 ? "済み" : "まだ"}\n`)
  .join("")}`;

it("shows a row far down a table, also when it is not drawn yet or the filter hides it", async () => {
  const { container, show } = await renderRequested(tableText, "品物200番", toTable);
  await expect.poll(() => isShown(container, "品物200番")).toBe(true);
  expect(findColored(container).map(({ tagName }) => tagName)).toStrictEqual(["TR"]);
  show("品物700番");
  await expect.poll(() => isShown(container, "品物700番")).toBe(true);

  const filter = page.getByRole("textbox", { name: "表の中を検索" });
  await filter.fill("品物70");
  await expect.element(page.getByText("品物200番")).not.toBeInTheDocument();
  // 見えている行なら、絞り込みは残す。
  show("品物701番");
  await expect.poll(() => isShown(container, "品物701番")).toBe(true);
  await expect.element(filter).toHaveValue("品物70");
  show("品物200番");
  await expect.poll(() => isShown(container, "品物200番")).toBe(true);
  await expect.element(filter).toHaveValue("");
  show("名前");
  await expect.poll(() => isShown(container, "名前")).toBe(true);
});

const big = (name: string) => `diff --git a/${name} b/${name}
--- a/${name}
+++ b/${name}
@@ -0,0 +1,1500 @@ ${name}の始まり
${countTo(1500)
  .map((number) => `+${name}の${number}番の行\n`)
  .join("")}`;
const diffText = `# title: 差分\n${big("a.txt")}${big("b.txt")}`;

it("shows a line far down a diff, also in a folded file", async () => {
  const { container, show } = await renderRequested(diffText, "b.txtの1203番", toDiff);
  await expect.poll(() => isShown(container, "b.txtの1203番")).toBe(true);
  await page.getByRole("button", { name: "すべて折りたたむ" }).click();
  await expect.element(page.getByText("b.txtの1203番")).not.toBeInTheDocument();
  show("a.txtの802番");
  await expect.poll(() => isShown(container, "a.txtの802番")).toBe(true);
  // ほかのファイルは、折りたたんだままにする。
  await expect
    .element(page.getByRole("button", { name: /^b\.txt/u }))
    .toHaveAttribute("aria-expanded", "false");
  show("b.txtの始まり");
  await expect.poll(() => isShown(container, "b.txtの始まり")).toBe(true);
  show("+++ b/a.txt");
  await expect.poll(() => isShown(container, "a.txt")).toBe(true);
  expect(findColored(container).map(({ tagName }) => tagName)).toStrictEqual(["BUTTON"]);
});

it("does not point at a line of a diff for the words between commits", async () => {
  const text = `${big("a.txt")}コミットの説明\n\n${big("b.txt")}`;
  const { container, show } = await renderRequested(text, "a.txtの3番", toDiff);
  await expect.poll(() => isShown(container, "a.txtの3番")).toBe(true);
  const readTop = () => container.querySelector(".diff-document-files")?.scrollTop;
  const before = readTop();
  show("コミットの説明");
  await waitForPaint();
  expect(readTop()).toBe(before);
});
