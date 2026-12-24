import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import type { CommentTarget } from "#shared/comment-log.ts";
import { CommentIdSchema, type CommentId } from "#shared/values.ts";
import { renderDiff } from "./diff-comments-test-render";

const start = vi.fn<(on: CommentTarget, text: string) => CommentId>(() =>
  CommentIdSchema.parse("new"),
);
let cleanup = () => {};

function render(log = "") {
  cleanup = renderDiff({ log, start });
}

beforeEach(async () => {
  await page.viewport(1200, 800);
  start.mockClear();
});
afterEach(() => {
  document.getSelection()?.removeAllRanges();
  cleanup();
});

const toLine = (name: string) => page.getByRole("button", { exact: true, name });
const first = toLine("a.ts の1行目にコメントする");
const removed = toLine("a.ts の変更前の2行目にコメントする");
const last = toLine("a.ts の3行目にコメントする");
const input = page.getByRole("textbox", { name: "コメントを書く" });

const readMarks = (mark: string) =>
  [...document.querySelectorAll(`[data-mark="${mark}"] .diff-row-text`)].map(
    ({ textContent }) => textContent,
  );

async function send(words: string) {
  await input.fill(words);
  await userEvent.keyboard("{Enter}");
}

it("comments on the pressed line, below the line", async () => {
  render();
  await removed.click();
  await expect.element(page.getByRole("region", { name: /a\.ts の変更前の2行目$/u })).toBeVisible();
  expect(readMarks("open")).toEqual(["const old = 1;"]);
  const card = document.querySelector(".comment-card");
  await expect
    .poll(() => card?.getBoundingClientRect().top)
    .toBeGreaterThan(removed.element().getBoundingClientRect().bottom);
  await send("なぜ消した？");
  expect(start).toHaveBeenCalledWith({ line: 2, path: "a.ts", side: "before" }, "なぜ消した？");
});

it("comments on several lines by dragging over the numbers, or with Shift", async () => {
  render();
  await userEvent.dragAndDrop(last, removed);
  const range = { endLine: 3, endSide: "after", line: 2, path: "a.ts", side: "before" };
  await send("この3行は？");
  expect(start).toHaveBeenLastCalledWith(range, "この3行は？");
  expect(document.getSelection()?.toString()).toBe("");

  await userEvent.keyboard("{Escape}");
  await first.click();
  await last.click({ modifiers: ["Shift"] });
  await send("全部は？");
  expect(start).toHaveBeenLastCalledWith(
    { endLine: 3, line: 1, path: "a.ts", side: "after" },
    "全部は？",
  );
});

it("chooses lines from the keyboard", async () => {
  render();
  await expect.element(first).toBeVisible();
  first.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  expect(document.activeElement).toBe(removed.element());
  await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}{Enter}");
  await send("この2行は？");
  expect(start).toHaveBeenCalledWith(
    { endLine: 2, endSide: "after", line: 2, path: "a.ts", side: "before" },
    "この2行は？",
  );
});

it("offers a comment on the lines of the selected code", async () => {
  render();
  await expect.element(first).toBeVisible();
  const [kept, , next] = document.querySelectorAll(".diff-row-text");
  const range = document.createRange();
  range.setStart(kept, 0);
  range.setEnd(next, 1);
  document.getSelection()?.addRange(range);
  await page.getByRole("button", { name: "選んだ文にコメントする" }).click();
  await send("ここは？");
  expect(start).toHaveBeenCalledWith(
    { endLine: 2, line: 1, path: "a.ts", side: "after" },
    "ここは？",
  );
});

it("shows the pin in the row, and brings a far line of a folded file into view", async () => {
  const lines = [
    '{"by":"user","id":"near","on":{"path":"a.ts","side":"after","line":1,"endLine":2},"text":"近く"}',
    '{"by":"ai","id":"far","on":{"path":"big.txt","side":"after","line":2500},"text":"遠く"}',
    '{"by":"ai","id":"gone","on":{"path":"a.ts","side":"after","line":99},"text":"消えた行"}',
  ];
  render(lines.join("\n"));
  await page.getByRole("button", { name: /^a\.ts の1〜2行目のコメント/u }).click();
  await expect.element(page.getByRole("region", { name: /a\.ts の1〜2行目$/u })).toBeVisible();
  expect(readMarks("open")).toEqual(["const kept = 1;", "const old = 1;", "const next = 2;"]);
  await page.getByRole("button", { name: "コメントを閉じる" }).click();
  await expect.poll(() => readMarks("commented")).toHaveLength(3);

  const folded = page.getByRole("button", { name: /^big\.txt(?! の)/u });
  await folded.click();
  await page.getByRole("button", { name: /^コメントの一覧/u }).click();
  await expect.element(page.getByText("a.ts の99行目（見つかりません）")).toBeVisible();
  await page.getByText("遠く").click();
  await expect.element(folded).toHaveAttribute("aria-expanded", "true");
  await expect.element(page.getByText("line 2500", { exact: true })).toBeInViewport();
});
