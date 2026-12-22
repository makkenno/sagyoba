/** 設定でごみ箱の大きさが分かり、空にできることの確認。 */
import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { until } from "./file-sync-e2e-until.ts";

export async function checkTrash(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
): Promise<void> {
  const trash = path.join(directory, ".sagyoba/trash");
  const images = path.join(directory, ".sagyoba/images");
  const imagesBefore = await readdir(images);
  assert.ok((await readdir(trash)).length > 0, "ここまでに消したファイルがある");

  await page.getByRole("button", { exact: true, name: "設定" }).click();
  const setting = page.getByRole("region", { name: "ごみ箱" });
  const empty = setting.getByRole("button", { name: "ごみ箱を空にする" });
  await empty.click();
  await setting.getByRole("alert").scrollIntoViewIfNeeded();
  await shoot(page, "trash");
  await empty.click();
  await until("ごみ箱が空になる", async () => (await readdir(trash)).length === 0);
  await setting.getByText("ファイル 0個").waitFor();
  assert.deepEqual(await readdir(images), imagesBefore, "使っている画像は残る");
  await page.keyboard.press("Escape");
}
