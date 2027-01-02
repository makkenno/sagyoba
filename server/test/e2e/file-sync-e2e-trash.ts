/** 設定でごみ箱の中を見て元に戻せることと、大きさが分かり、空にできることの確認。 */
import assert from "node:assert/strict";
import { readdir, readFile, writeFile } from "node:fs/promises";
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
  await checkRestore(page, directory, shoot);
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

/** 設定を開いたところから始める。ごみ箱のファイルを、コメントと一緒に元に戻す。 */
async function checkRestore(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
): Promise<void> {
  const trashed = path.join(directory, ".sagyoba/trash/2026-01-02T03-04-05.678Z-戻すノート.md");
  const comment = `${JSON.stringify({ by: "ai", id: "restored", text: "戻すコメント" })}\n`;
  await writeFile(trashed, "# 戻すノート\n\n消した文");
  await writeFile(`${trashed}.jsonl`, comment);

  await page.getByRole("button", { name: "削除したファイルを見る" }).click();
  const dialog = page.getByRole("dialog", { name: "ごみ箱" });
  await dialog.getByRole("button", { name: "戻すノート.md" }).click();
  await dialog.getByRole("region", { name: "ファイルの中身" }).getByText("消した文").waitFor();
  await shoot(page, "trash-file");
  await dialog.getByRole("button", { name: "ファイルを元に戻す" }).click();
  await dialog.getByText("「戻すノート.md」を元に戻しました").waitFor();
  assert.equal(
    await readFile(path.join(directory, "戻すノート.md"), "utf-8"),
    "# 戻すノート\n\n消した文",
  );
  assert.equal(
    await readFile(path.join(directory, ".sagyoba/comments/戻すノート.md.jsonl"), "utf-8"),
    comment,
  );
  await dialog.getByRole("button", { name: "閉じる" }).click();
  await page.locator('.diagram-list-item[data-file="戻すノート.md"]').waitFor();
}
