/** 後で送るコメントの確認。時刻は待たず、「今すぐ送る」で送る。時刻どおりに送ることは、サーバーの試験で確かめる。 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { checkImages } from "./file-sync-e2e-images.ts";
import { checkTrash } from "./file-sync-e2e-trash.ts";
import { until } from "./file-sync-e2e-until.ts";

/** 会話だけのノート「相談.md」を開いて、AI が待っていること。 */
export async function checkDelayedComments(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
): Promise<void> {
  const button = (name: string) => page.getByRole("button", { exact: true, name });
  const readLog = () => readFile(path.join(directory, ".sagyoba/comments/相談.md.jsonl"), "utf8");
  const input = page.getByRole("textbox", { name: "メッセージを書く" });
  const waiting = page.getByRole("list", { name: "送信予定のコメント" }).getByRole("listitem");
  const replies = page.getByText("指示を受け取りました。");
  const before = await replies.count();

  await input.fill("後で見て");
  await button("後で送る").click();
  await button("3時間後").hover();
  await shoot(page, "send-later");
  await button("3時間後").click();
  await waiting.getByText("後で見て").waitFor();
  assert.equal((await readLog()).includes("後で見て"), false, "時刻が来るまで、AI に渡さない");

  await page.reload();
  await waiting.getByText("後で見て").waitFor();
  await shoot(page, "send-later-waiting");
  await button("今すぐ送る").click();
  await until("送ると、呼んだ AI が返事をする", async () => (await replies.count()) === before + 1);
  assert.equal(await waiting.count(), 0, "送ったら、待っている一覧から消える");

  await input.fill("やめるコメント");
  await button("後で送る").click();
  await button("明日の 9:00").click();
  await waiting.getByText("やめるコメント").waitFor();
  await button("AI のスケジュール実行").click();
  const dialog = page.getByRole("dialog", { name: "AI のスケジュール実行" });
  await dialog.getByText("やめるコメント").waitFor();
  await dialog.getByRole("button", { name: "送信を取り消す" }).click();
  await dialog.getByRole("button", { name: "送信を取り消す" }).click();
  await until("取り消すと、一覧から消える", async () => (await waiting.count()) === 0);
  await button("閉じる").click();
  assert.equal((await readLog()).includes("やめるコメント"), false, "取り消したものは送らない");
  await checkImages(page, directory, shoot);
  await checkTrash(page, directory, shoot);
}
