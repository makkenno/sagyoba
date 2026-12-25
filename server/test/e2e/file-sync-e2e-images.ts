/** 会話に画像を添えると、AI が開けるファイルになり、画面にも出ることの確認。 */
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { until } from "./file-sync-e2e-until.ts";

/** 会話だけのノート「相談.md」を開いて、AI が待っていること。 */
export async function checkImages(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
): Promise<void> {
  const replies = page.getByText("指示を受け取りました。");
  const before = await replies.count();
  const folder = path.join(directory, ".sagyoba/images");
  // ノートに貼った画像が、先に入っていることがある。
  const earlier = await readdir(folder).catch((): string[] => []);
  const picture = await page.screenshot();
  await page
    .locator('.comment-form input[type="file"]')
    .setInputFiles({ buffer: picture, mimeType: "image/png", name: "画面.png" });
  await page.getByRole("img", { name: "画面.png" }).waitFor();
  await page.getByRole("textbox", { name: "メッセージを書く" }).fill("この画面を直して");
  await shoot(page, "image-draft");
  await page.keyboard.press("Enter");

  const image = page.getByRole("button", { name: "画像「画面.png」を大きく見る" });
  await image.waitFor();
  const name = (await readdir(folder)).find((saved) => !earlier.includes(saved)) ?? "";
  assert.ok(picture.equals(await readFile(path.join(folder, name))), "選んだ画像のまま残る");
  const log = await readFile(path.join(directory, ".sagyoba/comments/相談.md.jsonl"), "utf8");
  assert.ok(log.includes(`![画面.png](.sagyoba/images/${name})`), "AI が開ける場所が書いてある");
  await until("画像を添えても、AI が返事をする", async () => (await replies.count()) > before);

  await page.reload();
  await image.waitFor();
  await shoot(page, "image-sent");
  await image.click();
  await page.getByRole("dialog").getByRole("img", { name: "画面.png" }).waitFor();
  await shoot(page, "image-large");
  await page.keyboard.press("Escape");
  await until("大きい画像を閉じる", async () => (await page.getByRole("dialog").count()) === 0);
  await checkTextFile(page, folder, shoot);
}

async function checkTextFile(
  page: Page,
  folder: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
): Promise<void> {
  const replies = page.getByText("指示を受け取りました。");
  const before = await replies.count();
  const table = Buffer.from("品名,数\nりんご,3\n");
  await page
    .locator('.comment-form input[type="file"]')
    .setInputFiles({ buffer: table, mimeType: "text/csv", name: "在庫.csv" });
  await page.getByRole("list", { name: "添付するファイル" }).getByText("在庫.csv").waitFor();
  await shoot(page, "file-draft");
  await page.getByRole("button", { exact: true, name: "送る" }).click();
  const file = page.getByRole("button", { exact: true, name: "在庫.csv" });
  await file.waitFor();
  const saved = (await readdir(folder)).find((name) => name.endsWith(".csv")) ?? "";
  assert.ok(table.equals(await readFile(path.join(folder, saved))), "選んだファイルのまま残る");
  await until("ファイルを添えても、AI が返事をする", async () => (await replies.count()) > before);
  await file.click();
  await page.getByRole("dialog").getByText("りんご,3").waitFor();
  await shoot(page, "file-open");
  await page.keyboard.press("Escape");
  await until("ファイルを閉じる", async () => (await page.getByRole("dialog").count()) === 0);
  await shoot(page, "file-sent");
}
