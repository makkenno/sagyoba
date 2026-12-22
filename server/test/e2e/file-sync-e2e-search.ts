/** 名前だけでなく、中身とコメントも検索できることの確認。 */
import { appendFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { openNewFile, readOpenFile } from "./file-sync-e2e-open.ts";
import { until } from "./file-sync-e2e-until.ts";

export async function checkSearch(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
) {
  await writeFile(path.join(directory, "献立.md"), "# 献立\n\n- 金曜は麻婆豆腐にする\n");
  await openNewFile(page, "献立.md");
  await writeFile(path.join(directory, "買い物.md"), "# 買い物\n");
  await openNewFile(page, "買い物.md");
  await appendFile(
    path.join(directory, ".sagyoba/comments/買い物.md.jsonl"),
    '{"by":"ai","id":"c-buy","name":"Aoi","text":"麻婆豆腐の材料を足しました"}\n',
  );

  const input = page.getByRole("textbox", { name: "名前・本文・コメントを検索" });
  await input.fill("麻婆豆腐");
  const found = page.locator(".found-passage");
  await until("中身とコメントの両方で見つかる", async () => (await found.count()) === 2);
  await shoot(page, "search");
  await found.filter({ hasText: "3行目" }).click();
  await until("文のあるファイルが開く", async () => (await readOpenFile(page)) === "献立.md");
  await found.filter({ hasText: "Aoiのコメント" }).click();
  await until(
    "コメントのあるファイルが開く",
    async () => (await readOpenFile(page)) === "買い物.md",
  );
  await page.locator(".comment-card", { hasText: "材料を足しました" }).waitFor();

  await writeFile(path.join(directory, "献立.md"), "# 献立\n\n- 金曜はカレーにする\n");
  await until("書き換えると、検索の結果も変わる", async () => (await found.count()) === 1);
  await input.fill("");
  await found.first().waitFor({ state: "detached" });
}
