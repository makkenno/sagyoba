import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { cdp, page } from "vite-plus/test/browser/context";
import { renderSurface } from "./comment-surface-test-render";

let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1200, 800);
});

afterEach(async () => {
  cleanup();
  await cdp().send("Emulation.setScrollbarsHidden", { hidden: false });
});

async function render(log: string, seen: readonly string[]) {
  const surface = await renderSurface(log, { seenMessages: new Set(seen) });
  ({ cleanup } = surface);
  return surface;
}

it("opens a long thread at the latest message, with the title still in view", async () => {
  const replies = Array.from({ length: 12 }, (_, index) =>
    JSON.stringify({ by: "ai", reply: "t", text: `返事${index}` }),
  );
  await render(['{"by":"user","id":"t","on":"api","text":"質問"}', ...replies].join("\n"), [
    "a.mmd t line-13 ",
  ]);
  await page.getByRole("button", { name: /^注文APIのコメント/u }).click();
  const card = page.getByRole("region", { name: "コメント: 注文API" });
  await expect.element(card.getByText("返事11", { exact: true })).toBeInViewport();
  await expect.element(page.getByRole("button", { name: "コメントを閉じる" })).toBeInViewport();
  await expect.element(card.getByText("返事0", { exact: true })).not.toBeInViewport();
  // 固定した題名の上に、すき間から発言が見えない。
  const title = card.getByRole("heading").element().closest("header");
  const { top } = card.element().getBoundingClientRect();
  expect(title?.getBoundingClientRect().top).toBeLessThanOrEqual(top + 1);
});

/** 画面に収まらない長さの発言。 */
const toLongReply = (id: string) =>
  JSON.stringify({ by: "ai", id, reply: "t", text: `${id}${"\n長い返事".repeat(40)}` });
const longLog = [
  '{"by":"user","id":"t","on":"api","text":"質問"}',
  ...["r1", "r2", "r3"].map((id) => toLongReply(id)),
].join("\n");

/** 題名の下から、発言の頭までの長さ。 */
function readGap(index: number): number {
  const card = page.getByRole("region", { name: "コメント: 注文API" });
  const { bottom } = card.getByRole("heading").element().getBoundingClientRect();
  return card.getByRole("listitem").nth(index).element().getBoundingClientRect().top - bottom;
}
const isJustBelowTitle = (gap: number) => gap >= 0 && gap < 24;

it.each([
  { first: 2, name: "the first reply the person has not seen", seen: "r1" },
  { first: 3, name: "the latest message when all are seen", seen: "r3" },
])("opens a long thread at the start of $name", async ({ first, seen }) => {
  await render(longLog, [`a.mmd t ${seen} `]);
  await page.getByRole("button", { name: /^注文APIのコメント/u }).click();
  await expect.poll(() => readGap(first)).toSatisfy(isJustBelowTitle);
});

it("moves to what the person writes, but not to a reply while they are reading", async () => {
  const surface = await render(longLog, ["a.mmd t r1 "]);
  await page.getByRole("button", { name: /^注文APIのコメント/u }).click();
  await expect.poll(() => readGap(2)).toSatisfy(isJustBelowTitle);
  const withReply = `${longLog}\n${toLongReply("r4")}`;
  surface.update(withReply);
  await expect.element(page.getByRole("listitem").nth(4)).toBeInTheDocument();
  await expect.poll(() => readGap(2)).toSatisfy(isJustBelowTitle);

  const withMine = `${withReply}\n{"by":"user","id":"mine","reply":"t","text":"自分の返信"}`;
  surface.update(withMine);
  await expect
    .element(page.getByRole("listitem").nth(5).getByText("自分の返信", { exact: true }))
    .toBeInViewport();
  // 一番下にいるので、次の返事は頭から見せる。
  surface.update(`${withMine}\n${toLongReply("r5")}`);
  await expect.element(page.getByRole("listitem").nth(6)).toBeInTheDocument();
  await expect.poll(() => readGap(6)).toSatisfy(isJustBelowTitle);
});

it("shows the thread from the bottom on a narrow screen, and keeps the reply box in view", async () => {
  await page.viewport(390, 700);
  // スマホのスクロールバーは、幅を取らない。
  await cdp().send("Emulation.setScrollbarsHidden", { hidden: true });
  const replies = Array.from({ length: 12 }, (_, index) =>
    JSON.stringify({ by: "ai", reply: "t", text: `返事${index}` }),
  );
  await render(['{"by":"user","id":"t","on":"api","text":"質問"}', ...replies].join("\n"), [
    "a.mmd t line-13 ",
  ]);
  await page.getByRole("button", { name: /^注文APIのコメント/u }).click();
  const card = page.getByRole("region", { name: "コメント: 注文API" });
  const reply = card.getByRole("textbox", { name: "返信する" });
  await expect.element(reply).toBeInViewport({ ratio: 1 });
  const box = card.element().getBoundingClientRect();
  expect([box.left, box.right, box.bottom]).toEqual([0, 390, 700]);

  // キーボードが出て狭くなっても、新しい発言と返信の欄が見える。
  await page.viewport(390, 360);
  await expect.element(reply).toBeInViewport({ ratio: 1 });
  await expect.element(card.getByText("返事11", { exact: true })).toBeInViewport();
});
