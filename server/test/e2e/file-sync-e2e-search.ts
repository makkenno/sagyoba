/** 名前だけでなく、中身とコメントも検索できることの確認。 */
import assert from "node:assert/strict";
import { appendFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Locator, Page } from "playwright";
import { openNewFile, readOpenFile } from "./file-sync-e2e-open.ts";
import { chooseFileAction, until } from "./file-sync-e2e-until.ts";

/** 見つける行を、開いただけでは見えない所に置くための文。 */
const filler = "いつもの献立\n\n".repeat(100);

export async function checkSearch(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
) {
  await writeFile(
    path.join(directory, "献立.md"),
    "# 献立\n\n" + filler + "- 金曜は麻婆豆腐にする\n",
  );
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
  await found.filter({ hasText: "203行目" }).click();
  await until("文のあるファイルが開く", async () => (await readOpenFile(page)) === "献立.md");
  const line = page.locator(".cm-line", { hasText: "麻婆豆腐" });
  await until("見つけた行が画面に入る", () => isInViewport(line));
  await shoot(page, "search-line");
  await found.filter({ hasText: "Aoiのコメント" }).click();
  await until(
    "コメントのあるファイルが開く",
    async () => (await readOpenFile(page)) === "買い物.md",
  );
  await page.locator(".comment-card", { hasText: "材料を足しました" }).waitFor();

  await checkHiddenCard(page, directory);
  await checkSide(page);
  await checkOtherKinds(page, directory, shoot);
  await input.fill("麻婆豆腐");

  await writeFile(path.join(directory, "献立.md"), "# 献立\n\n- 金曜はカレーにする\n");
  await until("書き換えると、検索の結果も変わる", async () => (await found.count()) === 1);
  await input.fill("");
  await found.first().waitFor({ state: "detached" });
}

/** 絞り込みで隠れているカードも、結果を押すと見える。 */
async function checkHiddenCard(page: Page, directory: string) {
  const input = page.getByRole("textbox", { name: "名前・本文・コメントを検索" });
  await input.fill("");
  const cards = Array.from({ length: 40 }, (_, index) => `- [ ] 用事${index + 1}\n`).join("");
  const board = `# 用事\n\n<!-- sagyoba-mode: kanban -->\n\n## 未着手\n\n${cards}- [ ] 炊飯器を買う\n`;
  await writeFile(path.join(directory, "用事.md"), board);
  await openNewFile(page, "用事.md");
  const filter = page.getByRole("textbox", { name: "カードを絞り込む" });
  const card = page.locator(".kanban-card", { hasText: "炊飯器を買う" });
  await filter.fill("用事1");
  await card.waitFor({ state: "detached" });
  await input.fill("炊飯器");
  await page.locator(".found-passage", { hasText: "炊飯器" }).click();
  await until("隠れていたカードが画面に入る", () => isInViewport(card));
  assert.equal(await filter.inputValue(), "", "絞り込みをやめる");
}

/** 右に並べて開いているファイルなら、左を変えずに、右で見せる。 */
async function checkSide(page: Page) {
  const input = page.getByRole("textbox", { name: "名前・本文・コメントを検索" });
  await input.fill("");
  const row = page.locator(".diagram-list-row", { has: page.locator('[data-file="献立.md"]') });
  await chooseFileAction(row, "右に並べて開く");
  const side = page.locator('.canvas-pane[data-pane="side"]');
  await side.getByRole("textbox", { name: "Markdown" }).waitFor();
  await input.fill("麻婆豆腐");
  await page.locator(".found-passage", { hasText: "203行目" }).click();
  const line = side.locator(".cm-line", { hasText: "麻婆豆腐" });
  await until("右のファイルの行が画面に入る", () => isInViewport(line));
  await input.fill("");
  assert.equal(await readOpenFile(page), "用事.md", "左は変わらない");
  await side.getByRole("button", { name: /を閉じる$/u }).click();
  await side.waitFor({ state: "detached" });
}

/** 表、差分、HTML でも、別のファイルから押したときに、見つけた所まで動く。 */
async function checkOtherKinds(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
) {
  const input = page.getByRole("textbox", { name: "名前・本文・コメントを検索" });
  const numbers = Array.from({ length: 400 }, (_, index) => index + 1);
  const toLines = (line: (number: number) => string) =>
    numbers.map((number) => line(number)).join("");
  const files = {
    "棚.tsv": `品物\t数\n${toLines((number) => `缶詰${number}\t1\n`)}寒天の粉\t2\n`,
    "手順.diff": `--- a/a.txt\n+++ b/a.txt\n@@ -0,0 +1,401 @@\n${toLines((number) => `+手順${number}\n`)}+寒天を溶かす\n`,
    "作り方.html": `<!doctype html><title>作り方</title>\n${toLines((number) => `<p>手順${number}</p>\n`)}<p>寒天を冷やす</p>\n`,
  };
  await Promise.all(
    Object.entries(files).map(([name, text]) => writeFile(path.join(directory, name), text)),
  );
  await input.fill("寒天");
  const found = page.locator(".found-passage", { hasText: "寒天" });
  await until("3種類のファイルで見つかる", async () => (await found.count()) === 3);
  const open = async (words: string, place: Locator, name: string) => {
    await found.filter({ hasText: words }).click();
    await until(`「${words}」が画面に入る`, () => isInViewport(place));
    await shoot(page, name);
  };
  const html = page.frameLocator(".html-document iframe");
  await open("寒天の粉", page.locator(".table-row", { hasText: "寒天の粉" }), "search-table");
  await open("寒天を溶かす", page.locator(".diff-row", { hasText: "寒天を溶かす" }), "search-diff");
  await open("寒天を冷やす", html.locator("p", { hasText: "寒天を冷やす" }), "search-html");
}

async function isInViewport(line: Locator): Promise<boolean> {
  if ((await line.count()) === 0) return false;
  return line.evaluate((element) => {
    const { bottom, top } = element.getBoundingClientRect();
    return top >= 0 && bottom <= window.innerHeight;
  });
}
