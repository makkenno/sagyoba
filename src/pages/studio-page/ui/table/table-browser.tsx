import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  editTableDocument,
  tableTemplate,
  type TableDocument,
} from "../../../../entities/flowchart";
import { parseCommentLog } from "#shared/comment-log.ts";
import { CommentIdSchema, CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import type { Comments } from "../../model/comments/comments";
import { createAnswerStore } from "../../model/file-sync/answer-store";
import { CommentSurfaceHarness } from "../comments/comment-surface-harness";
import { TableView } from "./table-view";
import "@mantine/core/styles.css";
import "../studio-page.css";

const list = "名前\t状態\t数\n検索\t未着手\t10\n画面\t作業中\t2\n公開\t未着手\t\n";
const fileName = SyncedFileNameSchema.parse("a.tsv");

let cleanup = () => {};
afterEach(() => {
  cleanup();
});

async function render(text: string, log = "") {
  await page.viewport(1200, 800);
  const container = document.createElement("div");
  container.style.cssText = "display:grid;height:700px;width:1100px";
  document.body.append(container);
  const root = createRoot(container);
  const start = vi.fn<Comments["start"]>(() => CommentIdSchema.parse("new"));
  const send = vi.fn<Parameters<typeof createAnswerStore>[0]>(() => true);
  const store = createAnswerStore(send);
  let current: TableDocument = { ...tableTemplate, text, title: "一覧" };
  const draw = (next: TableDocument) => {
    current = next;
    root.render(
      <MantineProvider>
        <div className="app-shell" style={{ display: "grid", height: 700 }}>
          <CommentSurfaceHarness
            comments={{
              ...parseCommentLog(CommentLinesSchema.parse(log)),
              ais: [],
              aiNames: [],
              knownAiNames: [],
              canSend: true,
              confirm: () => {},
              fileName,
              findFirstToRead: () => 0,
              markSeen: () => {},
              reply: () => {},
              setDeleted: () => {},
              setReaction: () => {},
              setResolved: () => {},
              start,
              unconfirmed: [],
              changeDelayed: () => {},
              delayed: [],
              sendLater: () => {},
              unreadThreads: [],
            }}
            diagram={current}
          >
            <TableView
              answers={{ fileName, store }}
              document={current}
              onEdit={async (edit) => {
                await Promise.resolve();
                draw(editTableDocument(current, edit));
              }}
            />
          </CommentSurfaceHarness>
        </div>
      </MantineProvider>,
    );
  };
  draw(current);
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  await expect.poll(() => document.querySelector(".table-document")).not.toBeNull();
  return {
    readSaved: () => current.text,
    receive: (next: string) => {
      draw({ ...current, text: next });
    },
    send,
    start,
  };
}

const findCell = (row: number, column: number) => {
  const cell = document.querySelector<HTMLElement>(
    `[data-cell-row="${row}"][data-cell-column="${column}"]`,
  );
  if (cell === null) throw new Error(`セル ${row}, ${column} がない`);
  return cell;
};
const readNames = () =>
  [...document.querySelectorAll('[data-cell-column="0"]')].map(({ textContent }) => textContent);
const readTint = (row: number) =>
  findCell(row, 1).querySelector<HTMLElement>(".table-cell-text")?.dataset.tint;
const openColumn = async (name: string) => {
  await userEvent.click(page.getByRole("button", { name: `列「${name}」の操作` }));
};

function paste(target: Element, text: string, html = "") {
  const clipboardData = new DataTransfer();
  clipboardData.setData("text/plain", text);
  clipboardData.setData("text/html", html);
  target.dispatchEvent(
    new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData }),
  );
}

it("writes a pressed cell, and moves down with Enter", async () => {
  const { readSaved } = await render(list);
  await userEvent.click(findCell(1, 0));
  await userEvent.keyboard("と置換{Enter}");
  await expect.poll(readSaved).toBe(list.replace("検索", "検索と置換"));
  await expect.poll(() => document.activeElement).toBe(findCell(2, 0));
  await userEvent.keyboard("{ArrowRight}{Enter}{Escape}{Delete}");
  await expect.poll(readSaved).toContain("画面\t\t2");
  await expect.poll(() => document.activeElement).toBe(findCell(2, 1));
});

it("keeps line breaks in one line of the file", async () => {
  const { readSaved } = await render(list);
  await userEvent.click(findCell(3, 2));
  await userEvent.keyboard("a{Shift>}{Enter}{/Shift}b{Tab}");
  await expect.poll(readSaved).toContain("公開\t未着手\ta\\nb\n");
  expect(findCell(3, 2).textContent).toBe("a\nb");
});

it("offers the values already used in the column", async () => {
  const { readSaved } = await render(list);
  await userEvent.click(findCell(1, 1));
  await userEvent.click(page.getByRole("option", { name: "作業中" }));
  await expect.poll(readSaved).toContain("検索\t作業中\t10");
  // 候補があっても、書いた文のまま決められる。
  await userEvent.click(findCell(3, 1));
  await userEvent.clear(page.getByRole("textbox", { name: "3行目の「状態」" }));
  await userEvent.keyboard("作{Enter}");
  await expect.poll(readSaved).toContain("公開\t作\t");
});

it("does not lose what is being written when AI adds a row above", async () => {
  const { readSaved, receive } = await render(list);
  await userEvent.click(findCell(2, 2));
  await userEvent.keyboard("0");
  receive(list.replace("検索", "追加\t完了\t1\n検索"));
  await userEvent.keyboard("0{Enter}");
  await expect.poll(readSaved).toContain("追加\t完了\t1\n検索\t未着手\t10\n画面\t作業中\t200\n");
});

it("sorts, filters, and searches without changing the file", async () => {
  const { readSaved } = await render(list);
  await openColumn("数");
  await userEvent.click(page.getByRole("button", { name: "昇順で並べる" }));
  await expect.poll(readNames).toStrictEqual(["画面", "検索", "公開"]);
  await openColumn("状態");
  await userEvent.click(page.getByRole("checkbox", { name: "未着手" }));
  await userEvent.keyboard("{Escape}");
  await expect.poll(readNames).toStrictEqual(["検索", "公開"]);
  await expect.element(page.getByText("2件 / 全3件")).toBeVisible();
  await userEvent.fill(page.getByRole("textbox", { name: "表の中を検索" }), "公");
  await expect.poll(readNames).toStrictEqual(["公開"]);
  await userEvent.click(page.getByRole("button", { name: "すべての行を表示" }));
  await expect.poll(readNames).toStrictEqual(["画面", "検索", "公開"]);
  expect(readSaved()).toBe(list);
});

it("copies the shown rows as a Markdown table", async () => {
  await render(list);
  const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  await openColumn("数");
  await userEvent.click(page.getByRole("button", { name: "降順で並べる" }));
  await userEvent.keyboard("{Escape}");
  await userEvent.fill(page.getByRole("textbox", { name: "表の中を検索" }), "未着手");
  await expect.poll(readNames).toStrictEqual(["検索", "公開"]);
  await userEvent.click(page.getByRole("button", { name: "Markdown としてコピー" }));
  expect(writeText).toHaveBeenCalledWith(
    "| 名前 | 状態 | 数 |\n| --- | --- | --- |\n| 検索 | 未着手 | 10 |\n| 公開 | 未着手 |  |",
  );
  await expect.element(page.getByRole("button", { name: "コピーしました。" })).toBeVisible();
  writeText.mockRestore();
});

it("adds a row and starts writing it", async () => {
  const { readSaved } = await render(list);
  await userEvent.click(page.getByRole("button", { name: "行を追加" }));
  await expect.element(page.getByRole("textbox", { name: "4行目の「名前」" })).toHaveFocus();
  await userEvent.keyboard("検索{Enter}");
  await expect.poll(readSaved).toBe(`${list}検索 (2)\t\t\n`);
  await expect.poll(() => document.activeElement).toBe(findCell(4, 0));
});

it("adds, renames, and removes a column", async () => {
  const { readSaved } = await render(list);
  await userEvent.click(page.getByRole("button", { name: "列を追加" }));
  await userEvent.keyboard("担当{Enter}");
  await expect.poll(readSaved).toContain("名前\t状態\t数\t担当\n");
  await openColumn("数");
  await userEvent.click(page.getByRole("button", { name: "名前を変える" }));
  await userEvent.fill(page.getByRole("textbox", { name: "列の名前" }), "件数");
  await userEvent.keyboard("{Enter}");
  await expect.poll(readSaved).toContain("名前\t状態\t件数\t担当\n");
  await openColumn("件数");
  await userEvent.click(page.getByRole("button", { name: "列を削除" }));
  await expect.poll(readSaved).toContain("名前\t状態\t担当\n検索\t未着手\n");
});

it("pastes cells from a spreadsheet, and a sentence as one cell", async () => {
  const { readSaved } = await render(list);
  findCell(3, 1).focus();
  paste(findCell(3, 1), '完了\t"1\n2"\r\n済み\t3\r\n');
  await expect.poll(readSaved).toContain("公開\t完了\t1\\n2\n\t済み\t3\n");
  await userEvent.click(findCell(1, 2));
  const input = page.getByRole("textbox", { name: "1行目の「数」" }).element();
  paste(input, "a\tb");
  await expect.poll(readSaved).toContain("名前\t状態\t数\t列 4\n検索\t未着手\ta\tb\n");
});

it("starts an empty file from a pasted table", async () => {
  const { readSaved } = await render("");
  paste(page.getByRole("textbox", { name: "表の貼り付け" }).element(), "a\tb\nx\ty");
  await expect.poll(readSaved).toBe("a\tb\nx\ty\n");
});

it("opens a row, and keeps it open when its name changes", async () => {
  const { readSaved } = await render(list);
  await userEvent.click(page.getByRole("button", { name: "「画面」を開く" }));
  const details = page.getByRole("dialog", { name: "2行目の詳細" });
  await userEvent.fill(details.getByRole("textbox", { name: "名前" }), "新しい画面");
  await userEvent.fill(details.getByRole("textbox", { name: "状態" }), "完了");
  await userEvent.keyboard("{Escape}");
  await expect.poll(readSaved).toContain("新しい画面\t完了\t2\n");
  await expect.poll(() => document.querySelector(".table-details")).toBeNull();
});

it("removes the opened row", async () => {
  const { readSaved } = await render(list);
  await userEvent.click(page.getByRole("button", { name: "「画面」を開く" }));
  await userEvent.click(page.getByRole("button", { name: "行を削除" }));
  await expect.poll(readSaved).toBe(list.replace("画面\t作業中\t2\n", ""));
  expect(document.querySelector(".table-details")).toBeNull();
});

it("comments on a row by the value of its first column", async () => {
  const log = `${JSON.stringify({ by: "user", id: "c-1", on: "画面", text: "これは何？" })}\n`;
  const { start } = await render(list, log);
  await expect
    .poll(() => document.querySelector(".table-row-pins")?.closest("tr")?.dataset.cardId)
    .toBe("画面#0");
  await userEvent.click(page.getByRole("button", { name: "「公開」にコメントする" }));
  await userEvent.keyboard("いつ？");
  await userEvent.keyboard("{Meta>}{Enter}{/Meta}");
  await expect.poll(() => start.mock.calls.at(0)?.slice(0, 2)).toStrictEqual(["公開", "いつ？"]);
});

it("colors the values of a column, and remembers it outside the file", async () => {
  const { readSaved, send } = await render(list);
  await openColumn("状態");
  await userEvent.click(page.getByRole("switch", { name: "値に色を付ける" }));
  await userEvent.keyboard("{Escape}");
  await expect.poll(() => readTint(1)).toBeDefined();
  expect(readTint(1)).toBe(readTint(3));
  expect(readTint(1)).not.toBe(readTint(2));
  expect(send).toHaveBeenCalledWith({ answers: { "tint:状態": true }, name: fileName });
  expect(readSaved()).toBe(list);
});
