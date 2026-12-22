/** ファイルをフォルダに分け、動かしてもコメントとリンクが切れないことの確認。 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { openNewFile, readOpenFile } from "./file-sync-e2e-open.ts";
import { until } from "./file-sync-e2e-until.ts";

export async function checkFolders(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
) {
  const at = (...names: readonly string[]) => path.join(directory, ...names);
  const row = (name: string) =>
    page.locator(".diagram-list-row", { has: page.locator(`[data-file="${name}"]`) });
  const folder = (name: string) => page.locator(`.folder-section[data-folder="${name}"]`);

  await writeFile(at("計画.md"), "# 計画\n\n本文\n");
  await openNewFile(page, "計画.md");
  await writeFile(at("目次.md"), "# 目次\n\n[計画へ](計画.md)\n");
  await row("目次.md").waitFor();
  await writeFile(
    at(".sagyoba/comments/計画.md.jsonl"),
    '{"by":"ai","id":"c-plan","name":"Aoi","text":"移しても残るコメント"}\n',
  );

  await page.getByRole("button", { name: "新しいフォルダ" }).click();
  await page.getByRole("textbox", { name: "フォルダの名前" }).fill("仕事");
  await page.keyboard.press("Enter");
  await folder("仕事").waitFor();
  assert.ok(existsSync(at("仕事")), "本物のフォルダができる");

  await row("計画.md").dragTo(folder("仕事"));
  await until("ドラッグでフォルダへ移る", () => existsSync(at("仕事/計画.md")));
  assert.ok(!existsSync(at("計画.md")));
  await folder("仕事").locator('[data-file="計画.md"]').waitFor();
  assert.deepEqual(await page.getByRole("alert").allTextContents(), [], "なくなったと知らせない");
  await until("AI に、ファイルの場所を知らせる", async () =>
    (await readFile(at(".sagyoba/state.json"), "utf8")).includes('"path": "仕事/計画.md"'),
  );
  await shoot(page, "folders");

  await row("目次.md").locator(".diagram-list-item").click();
  await page.locator(".note-link").click();
  await until("移した後も、リンクで開ける", async () => (await readOpenFile(page)) === "計画.md");
  await page
    .getByRole("button", { name: /コメントの一覧/u })
    .first()
    .click();
  await page.getByText("移しても残るコメント").first().waitFor();
  await page.keyboard.press("Escape");

  await mkdir(at("保管"));
  await rename(at("仕事"), at("保管/仕事"));
  await folder("保管/仕事").locator('[data-file="計画.md"]').waitFor();
  assert.deepEqual(await page.getByRole("alert").allTextContents(), [], "AI が動かしても追いつく");

  await folder("保管/仕事").locator(".folder-row").dragTo(row("目次.md"));
  await until("フォルダもドラッグで外へ出せる", () => existsSync(at("仕事/計画.md")));

  await row("計画.md").hover();
  await row("計画.md")
    .getByRole("button", { name: /を削除$/u })
    .click();
  await until("フォルダの中のファイルを消せる", () => !existsSync(at("仕事/計画.md")));
  await page
    .locator(".file-sync-notice", { hasText: "を削除しました" })
    .getByRole("button", { name: "元に戻す" })
    .click();
  await until("元に戻すと、元のフォルダに戻る", () => existsSync(at("仕事/計画.md")));

  await row("計画.md").hover();
  await row("計画.md")
    .getByRole("button", { name: /をフォルダへ移動$/u })
    .click();
  await page.getByRole("menuitem", { name: "フォルダの外へ出す" }).click();
  await until("メニューでも外へ出せる", () => existsSync(at("計画.md")));
  for (const name of ["仕事", "保管"]) {
    // 1つずつ消えるのを待つ。
    // oxlint-disable-next-line no-await-in-loop
    await page.getByRole("button", { name: `フォルダ「${name}」の操作` }).click();
    // oxlint-disable-next-line no-await-in-loop
    await page.getByRole("menuitem", { name: "削除", exact: true }).click();
    // oxlint-disable-next-line no-await-in-loop
    await until("空のフォルダを消せる", () => !existsSync(at(name)));
  }
}
