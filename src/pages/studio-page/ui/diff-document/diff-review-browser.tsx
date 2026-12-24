import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { DiffLinesTargetSchema } from "#shared/comment-line-schemas.ts";
import type { CommentTarget } from "#shared/comment-log.ts";
import { ReviewDraftSchema } from "#shared/review-drafts.ts";
import { AiNameSchema, CommentIdSchema, type CommentId } from "#shared/values.ts";
import type { Comments } from "../../model/comments/comments";
import type { Review } from "../../model/comments/review";
import { renderDiff } from "./diff-comments-test-render";

const start = vi.fn<(on: CommentTarget, text: string) => CommentId>(() =>
  CommentIdSchema.parse("new"),
);
let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1200, 800);
  start.mockClear();
});
afterEach(() => {
  cleanup();
});

function render(log: string, review: Review, ais: Comments["ais"] = []) {
  cleanup = renderDiff({ ais, log, review, start });
}

const last = page.getByRole("button", { exact: true, name: "a.ts の3行目にコメントする" });
const input = page.getByRole("textbox", { name: "コメントを書く" });

const createReview = (texts: readonly string[] = []) => ({
  add: vi.fn<Review["add"]>(),
  drafts: texts.map((written, index) =>
    ReviewDraftSchema.parse({
      id: `d-${index}`,
      name: "a.diff",
      on: { line: index + 1, path: "a.ts", side: "after" },
      text: written,
    }),
  ),
  edit: vi.fn<Review["edit"]>(),
  remove: vi.fn<Review["remove"]>(),
  send: vi.fn<Review["send"]>(() => CommentIdSchema.parse("all")),
});

it("collects a comment instead of sending it, and closes to read on", async () => {
  const review = createReview();
  render("", review);
  await last.click();
  await input.fill("名前を変えて");
  await page.getByRole("button", { name: "レビューに追加" }).click();
  expect(review.add).toHaveBeenCalledWith(
    DiffLinesTargetSchema.parse({ line: 3, path: "a.ts", side: "after" }),
    "名前を変えて",
  );
  await expect.element(input).not.toBeInTheDocument();
  await last.click();
  await input.fill("これは？");
  await page.getByRole("button", { name: "すぐ聞く" }).click();
  expect(start).toHaveBeenCalledOnce();
  expect(review.add).toHaveBeenCalledOnce();
});

it("changes a draft from its mark on the line", async () => {
  const review = createReview(["はじめ"]);
  render("", review);
  await page.getByRole("button", { name: "a.ts の1行目の下書き" }).click();
  await page.getByRole("button", { name: "直す" }).click();
  await page.getByRole("textbox", { name: "下書きを直す" }).fill("直した");
  await page.getByRole("button", { name: "保存" }).click();
  expect(review.edit).toHaveBeenCalledWith(review.drafts[0], "直した");
  await page.getByRole("button", { name: "下書きを消す" }).click();
  await page.getByRole("button", { name: "下書きを消す" }).click();
  expect(review.remove).toHaveBeenCalledWith("d-0");
});

it("sends all the drafts to the AI that waits", async () => {
  const review = createReview(["1つ目", "2つ目"]);
  render("", review, [
    { name: AiNameSchema.parse("Haru"), state: "working" },
    { name: AiNameSchema.parse("Sora"), state: "waiting" },
  ]);
  await page.getByRole("button", { name: "レビュー中 2件" }).click();
  await expect.element(page.getByText("2つ目")).toBeVisible();
  await expect.element(page.getByRole("combobox", { name: "任せる AI" })).toHaveValue("Sora");
  await page.getByRole("textbox", { name: "全体への一言（任意）" }).fill("テストも足して");
  await page.getByRole("button", { name: "2件をまとめて頼む" }).click();
  expect(review.send).toHaveBeenCalledWith("テストも足して", "Sora");
});

it("shows how many of the collected comments AI answered, and opens them", async () => {
  const lines = [
    '{"by":"user","id":"all","review":["one","two"],"text":"まとめて"}',
    '{"by":"user","id":"one","on":{"path":"a.ts","side":"after","line":1},"text":"1つ目"}',
    '{"by":"user","id":"two","on":{"path":"a.ts","side":"after","line":3},"text":"2つ目"}',
    '{"by":"ai","reply":"one","text":"直しました"}',
  ];
  render(lines.join("\n"), createReview());
  await page.getByRole("button", { name: /^コメントの一覧/u }).click();
  await page.getByText("まとめて", { exact: true }).click();
  await page.getByText("2件中 1件に AI が返信").click();
  await page.getByRole("button", { name: /1つ目/u }).click();
  await expect.element(page.getByText("直しました")).toBeVisible();
});
