import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import type { CommentTarget } from "#shared/comment-log.ts";
import type { ConfirmedThread } from "#shared/unconfirmed-thread.ts";
import { CommentIdSchema, SyncedFileNameSchema, type CommentId } from "#shared/values.ts";
import { renderSurface } from "./comment-surface-test-render";

const start = vi.fn<(on: CommentTarget, text: string) => CommentId>(() =>
  CommentIdSchema.parse("new"),
);
const setReaction = vi.fn<(messageId: string, emoji: string, isAdded: boolean) => void>();
const clickDiagram = vi.fn<() => void>();
let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1200, 800);
  start.mockClear();
  setReaction.mockClear();
  clickDiagram.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

async function render(log: string) {
  const surface = await renderSurface(log, { onClickDiagram: clickDiagram, setReaction, start });
  ({ cleanup } = surface);
  return surface.node;
}

it("comments on the pressed element without touching the diagram", async () => {
  const node = await render("");
  await page.getByRole("button", { name: "コメント", exact: true }).click();
  await node.click();
  expect(clickDiagram).not.toHaveBeenCalled();

  const input = page.getByRole("textbox", { name: "コメントを書く" });
  await input.fill("これは？");
  // 変換を決める Enter は、Safari では確定した後に keyCode 229 で届く。
  for (const typing of [{ isComposing: true }, { keyCode: 229 }]) {
    input
      .element()
      .dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Enter", ...typing }));
  }
  await userEvent.keyboard("何");
  await userEvent.keyboard("{Enter}");
  expect(start.mock.calls).toEqual([["api", "これは？何"]]);

  await userEvent.keyboard("{Escape}");
  await node.click();
  expect(clickDiagram).toHaveBeenCalledOnce();
});

it("comments on the focused element from the keyboard, but not while typing", async () => {
  const node = await render("");
  node.element().focus();
  await userEvent.keyboard("c");
  await expect.element(page.getByRole("region", { name: "コメント: 注文API" })).toBeVisible();
  await userEvent.keyboard("cc");
  await expect.element(page.getByRole("textbox", { name: "コメントを書く" })).toHaveValue("cc");
});

it("offers a comment next to the pressed element", async () => {
  const node = await render("");
  await node.click();
  expect(clickDiagram).toHaveBeenCalledOnce();
  const button = page.getByRole("button", { name: "選択した場所にコメントする" });
  await expect.element(button).toBeVisible();
  const { bottom } = node.element().getBoundingClientRect();
  expect(button.element().getBoundingClientRect().top).toBeGreaterThan(bottom);
  await button.click();
  await page.getByRole("textbox", { name: "コメントを書く" }).fill("これは？");
  await userEvent.keyboard("{Enter}");
  expect(start).toHaveBeenCalledWith("api", "これは？");
  await userEvent.keyboard("{Escape}");
  await expect.element(button).not.toBeInTheDocument();
});

it("offers a comment when the name of a line is pressed", async () => {
  await render("");
  const button = page.getByRole("button", { name: "選択した場所にコメントする" });
  await page.getByRole("button", { name: "線の名前" }).click();
  await expect.element(button).toBeVisible();
  await button.click();
  await expect.element(page.getByRole("region", { name: /^コメント: 保存/u })).toBeVisible();
});

it("picks the AI to talk to after @, without sending or closing", async () => {
  const node = await render("");
  node.element().focus();
  await userEvent.keyboard("c");
  const input = page.getByRole("textbox", { name: "コメントを書く" });
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("お願い @");
  await expect.element(page.getByRole("option", { name: "@Haru" })).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "@Sora" }))
    .toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("お願い @Sora ");
  expect(start).not.toHaveBeenCalled();

  await userEvent.keyboard("@h");
  await expect.element(page.getByRole("option", { name: "@Sora" })).not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("option")).not.toBeInTheDocument();
  await expect.element(input).toHaveValue("お願い @Sora @h");
  await userEvent.keyboard("{Enter}");
  expect(start).toHaveBeenCalledWith("api", "お願い @Sora @h");
});

it("stays open on a wide screen when the person presses outside", async () => {
  const node = await render('{"by":"ai","id":"t","on":"api","text":"質問"}');
  const card = page.getByRole("region", { name: "コメント: 注文API" });
  await page.getByRole("button", { name: /^注文APIのコメント/u }).click();
  await node.click();
  expect(clickDiagram).toHaveBeenCalledOnce();
  await expect.element(card).toBeVisible();
  await page.getByRole("button", { name: "コメントを閉じる" }).click();
  await expect.element(card).not.toBeInTheDocument();
});

it("closes on a phone when the person presses outside, but keeps a comment they are writing", async () => {
  // どの条件にも当てはまる画面にして、スマホとみなさせる。
  vi.spyOn(window, "matchMedia").mockReturnValue(matchMedia("all"));
  const node = await render('{"by":"ai","id":"t","on":"api","text":"質問"}');
  const card = page.getByRole("region", { name: "コメント: 注文API" });
  await page.getByRole("button", { name: /^注文APIのコメント/u }).click();
  await page.getByRole("button", { name: "「質問」にリアクションを付ける" }).click();
  await page.getByRole("button", { name: "👍" }).click();
  expect(setReaction).toHaveBeenCalledWith("t", "👍", true);
  await expect.element(card).toBeVisible();

  const input = page.getByRole("textbox", { name: "返信する" });
  await input.fill("書きかけ");
  await node.click();
  await expect.element(input).toHaveValue("書きかけ");
  await input.fill("");
  await node.click();
  await expect.element(card).not.toBeInTheDocument();
});

it("shows the names of AI and who is working on it", async () => {
  await render(
    '{"by":"ai","name":"Aoi","id":"t","on":"api","text":"質問"}\n{"by":"user","reply":"t","text":"はい"}\n{"by":"ai","name":"Ren","read":"t"}',
  );
  await page.getByRole("button", { name: /^注文APIのコメント/u }).click();
  await expect.element(page.getByText("Aoi", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Ren が対応中です")).toBeVisible();
  const activity = page.getByText(/^ファイルを読んでいます: 設計/u);
  await expect.element(activity).toBeVisible();
  const card = page.getByRole("region", { name: "コメント: 注文API" });
  expect(activity.element().getBoundingClientRect().right).toBeLessThan(
    card.element().getBoundingClientRect().right,
  );
});

it("marks the pin only while AI is working on the comment", async () => {
  const asked = '{"by":"user","id":"t","on":"api","text":"直して"}\n';
  const taken = `${asked}{"by":"ai","name":"Ren","read":"t"}\n`;
  const surface = await renderSurface(asked);
  ({ cleanup } = surface);
  const working = page.getByRole("button", { name: /^注文APIのコメント.*Ren が対応中です$/u });
  await expect.element(page.getByRole("button", { name: /^注文APIのコメント/u })).toBeVisible();
  await expect.element(working).not.toBeInTheDocument();

  surface.update(taken);
  await expect.element(working).toBeVisible();
  expect(document.querySelectorAll(".comment-pin > .comment-pin-working")).toHaveLength(1);

  surface.update(`${taken}{"by":"ai","name":"Ren","reply":"t","text":"直しました"}\n`);
  await expect.element(working).not.toBeInTheDocument();
  expect(document.querySelector(".comment-pin-working")).toBeNull();
});

it("shows only the first two lines of a long comment on hover", async () => {
  const text = `書き出し${"長いコメント。".repeat(200)}`;
  await render(JSON.stringify({ by: "ai", on: "api", text }));
  await page.getByRole("button", { name: /^注文APIのコメント/u }).hover();
  const preview = page.getByText(/^書き出し/u);
  await expect.element(preview).toBeVisible();
  const element = preview.element();
  expect(element.clientHeight).toBeLessThan(60);
  expect(element.scrollHeight).toBeGreaterThan(element.clientHeight);
});

it("keeps the pin on the element while it moves", async () => {
  const node = await render('{"by":"ai","on":"api","text":"質問"}');
  const pin = page.getByRole("button", { name: "注文APIのコメント（1件、AI から）" });
  await expect.element(pin).toBeVisible();
  const distance = () =>
    pin.element().getBoundingClientRect().left - node.element().getBoundingClientRect().right;
  const before = distance();
  node
    .element()
    .setAttribute("style", "height:60px;left:500px;position:absolute;top:90px;width:120px");
  await expect.poll(() => Math.abs(distance() - before)).toBeLessThan(1);

  await pin.click();
  await expect
    .element(page.getByRole("region", { name: "コメント: 注文API" }))
    .toMatchTextContent(/質問/u);
});

it("shows whether AI has read a comment, and toggles reactions", async () => {
  await render(
    '{"by":"user","id":"t","on":"api","text":"質問"}\n{"by":"ai","react":"t","emoji":"👀"}\n{"by":"user","react":"t","emoji":"👍"}\n{"by":"user","id":"r","reply":"t","text":"追加"}',
  );
  await page.getByRole("button", { name: /^注文APIのコメント/u }).click();
  const [first, second] = page.getByRole("listitem").elements();
  expect(first?.textContent).toContain("既読");
  expect(second?.textContent).toContain("未読");

  await page.getByRole("button", { name: "👀 1件（AI）" }).click();
  expect(setReaction).toHaveBeenLastCalledWith("t", "👀", true);
  await page.getByRole("button", { name: "👍 1件（あなた）" }).click();
  expect(setReaction).toHaveBeenLastCalledWith("t", "👍", false);
  await page.getByRole("button", { name: "「追加」にリアクションを付ける" }).click();
  await page.getByRole("button", { name: "🎉" }).click();
  expect(setReaction).toHaveBeenLastCalledWith("r", "🎉", true);
});

it("shows a resolved thread even when the diagram has no pins", async () => {
  await render('{"by":"user","id":"t","on":"api","text":"質問"}\n{"by":"user","resolve":"t"}');
  await page.getByRole("button", { name: "コメントの一覧（未解決 0件）" }).click();
  await page.getByText("解決済み（1件）").click();
  await page.getByRole("button", { name: /質問/u }).click();
  const card = page.getByRole("region", { name: "コメント: 注文API" });
  await expect.poll(() => getComputedStyle(card.element()).opacity).toBe("1");
  await expect.element(card.getByText("解決済み", { exact: true })).toBeVisible();
  await expect.element(card.getByRole("button", { name: "未解決に戻す" })).toBeVisible();
});

it("resolves and reopens a thread from the list without opening it", async () => {
  const setResolved = vi.fn<(id: CommentId, isResolved: boolean) => void>();
  const log = '{"by":"ai","id":"t","on":"api","text":"質問"}\n';
  const surface = await renderSurface(log, { setResolved });
  ({ cleanup } = surface);
  await page.getByRole("button", { name: "コメントの一覧（未解決 1件）" }).click();
  await page.getByRole("button", { name: "注文APIのコメントを解決済みにする" }).click();
  expect(setResolved).toHaveBeenLastCalledWith("t", true);

  surface.update(`${log}{"by":"user","resolve":"t"}\n`);
  const list = page.getByRole("region", { name: "コメント: 一覧" });
  await expect.element(list).toBeVisible();
  expect(list.element().contains(document.activeElement)).toBe(true);
  await list.getByText("解決済み（1件）").click();
  await list.getByRole("button", { name: "注文APIのコメントを未解決に戻す" }).click();
  expect(setResolved).toHaveBeenLastCalledWith("t", false);
});

it("keeps the draft when a dialog above it is closed with Escape", async () => {
  const node = await render("");
  await page.getByRole("button", { name: "コメント", exact: true }).click();
  await node.click();
  const input = page.getByRole("textbox", { name: "コメントを書く" });
  await input.fill("書きかけ");
  const dialog = document.createElement("div");
  dialog.role = "dialog";
  dialog.tabIndex = -1;
  document.body.append(dialog);
  dialog.focus();
  await userEvent.keyboard("{Escape}");
  dialog.remove();
  await expect.element(input).toHaveValue("書きかけ");
});

it("asks the person to check a comment without a record, and passes it to AI", async () => {
  const confirm = vi.fn<(thread: ConfirmedThread) => void>();
  const thread = CommentIdSchema.parse("a");
  const held = { messages: [thread], name: SyncedFileNameSchema.parse("a.mmd"), thread };
  ({ cleanup } = await renderSurface('{"by":"user","id":"a","on":"api","text":"仕込み\\u200b"}', {
    confirm,
    unconfirmed: [held],
  }));
  await page.getByRole("button", { name: /^注文APIのコメント/u }).click();
  await expect.element(page.getByText("未確認", { exact: true })).toBeVisible();
  await expect
    .element(page.getByText(String.raw`user: 仕込み\u{200b}`, { exact: false }))
    .toBeVisible();
  await page.getByRole("button", { name: "中身を確かめたので、AI に渡す" }).click();
  expect(confirm).toHaveBeenCalledWith({
    ...held,
    content: JSON.stringify(["api", [["a", "user", "", "仕込み\u200B"]]]),
  });
});
