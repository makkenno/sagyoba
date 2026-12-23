/** HTML の中で選んだものや書いたものが残り、AI に送れることの確認。 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { parseCommentLog } from "#shared/comment-log.ts";
import { CommentLinesSchema } from "#shared/values.ts";
import { openNewFile } from "./file-sync-e2e-open.ts";
import { until } from "./file-sync-e2e-until.ts";

const text = `<!doctype html><html><head><title>候補</title></head><body><h1>候補</h1>
<fieldset><legend>1枚目</legend>
<input type="radio" name="c1" id="y1"><label for="y1">入れる</label>
<input type="radio" name="c1" id="n1"><label for="n1">入れない</label></fieldset>
<fieldset><legend>2枚目</legend>
<input type="radio" name="c2" id="y2"><label for="y2">入れる</label></fieldset>
<label>メモ <textarea id="memo"></textarea></label>
<label>デッキ <select id="deck"><option value="a">技術</option><option value="b">雑学</option></select></label>
<input type="password" id="secret"></body></html>
`;

export async function checkAnswers(page: Page, directory: string) {
  const file = path.join(directory, "form.html");
  const saved = path.join(directory, ".sagyoba/answers/form.html.json");
  const log = path.join(directory, ".sagyoba/comments/form.html.jsonl");
  const hasSaved = async (part: string) =>
    existsSync(saved) && (await readFile(saved, "utf8")).includes(part);
  await writeFile(file, text);
  await openNewFile(page, "form.html");
  const frame = page.frameLocator(".html-document iframe");
  const memo = frame.getByLabel("メモ");
  const isRestored = async () =>
    (await frame.locator("#n1").isChecked()) &&
    !(await frame.locator("#y1").isChecked()) &&
    (await memo.inputValue()) === "cを短く" &&
    (await frame.getByLabel("デッキ").inputValue()) === "b";

  await frame.getByText("入れる").first().click();
  await frame.getByText("入れない").click();
  await memo.pressSequentially("cを短く");
  await frame.getByLabel("デッキ").selectOption("b");
  await frame.locator("#secret").fill("hidden-word");
  await until("選んだものがファイルに残る", () => hasSaved('"b"'));
  const answers: unknown = JSON.parse(await readFile(saved, "utf8"));
  assert.deepEqual(answers, { deck: ["b"], memo: "cを短く", n1: true, y1: false });
  assert.equal(await readFile(file, "utf8"), text, "HTML は書き換えない");

  await page.reload();
  await until("ページを読み直しても、選んだものが戻る", isRestored);
  await page.locator('.diagram-list-item[data-file="order.mmd"]').click();
  await page.locator('.diagram-list-item[data-file="form.html"]').click();
  await until("ほかのファイルから戻っても、選んだものが戻る", isRestored);
  await writeFile(file, text.replace("<h1>候補", "<h1>直した候補"));
  await frame.getByRole("heading", { name: "直した候補" }).waitFor();
  await until("AI が直しても、選んだものが戻る", isRestored);

  await page.getByRole("button", { name: "回答を AI に送る" }).click();
  await page.getByRole("region", { name: "AI に送る内容" }).getByText("1枚目: 入れない").waitFor();
  assert.ok(!existsSync(log), "確かめるまで送らない");
  await page.getByRole("button", { name: "この内容で送る" }).click();
  await until("答えがコメントになる", () => existsSync(log));
  const [thread] = parseCommentLog(CommentLinesSchema.parse(await readFile(log, "utf8"))).threads;
  assert.equal(
    thread?.messages[0]?.text,
    "HTML のフォームに入力した回答です。\n1枚目: 入れない\n2枚目: （未回答）\nメモ: cを短く\nデッキ: 雑学",
  );
  assert.equal(thread?.on, undefined, "ファイルの全体に付く");
  await page
    .getByRole("region", { name: /^コメント/u })
    .getByText("1枚目: 入れない")
    .waitFor();
  await page.getByRole("button", { name: "コメントを閉じる" }).click();
}
