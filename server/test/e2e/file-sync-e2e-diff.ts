/** 差分の確認。見るだけで、ノートと左右に並べて開け、コメントを付けられる。 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { openNewFile, readOpenFile } from "./file-sync-e2e-open.ts";
import { until } from "./file-sync-e2e-until.ts";

const text = `# title: 検索を速くする
# pr: https://github.com/owner/repo/pull/12
diff --git a/search.ts b/search.ts
--- a/search.ts
+++ b/search.ts
@@ -1 +1 @@
-const slow = 1;
+const fast = 2;
`;

export async function checkDiff(page: Page, directory: string) {
  const file = path.join(directory, "PR-12.diff");
  const log = path.join(directory, ".sagyoba/comments/PR-12.diff.jsonl");
  await writeFile(file, text);
  await openNewFile(page, "PR-12.diff");
  const diff = page.getByRole("region", { name: "検索を速くする" });
  await diff.getByText("const fast = 2;").waitFor();
  await diff.getByRole("link", { name: "PR #12" }).waitFor();

  await writeFile(path.join(directory, "review.md"), "# レビューのメモ\n");
  const row = page.locator(".diagram-list-row", { has: page.locator('[data-file="review.md"]') });
  await row.hover();
  const toggle = row.getByRole("button", { name: /を右に並べて開く$/u });
  await toggle.click();
  const note = page.getByRole("textbox", { name: "Markdown" });
  await note.press("ControlOrMeta+End");
  await note.pressSequentially("ここを聞く");
  await until("差分の右で書いたメモが、ファイルに書かれる", async () =>
    (await readFile(path.join(directory, "review.md"), "utf8")).endsWith("ここを聞く"),
  );
  assert.equal(await readOpenFile(page), "PR-12.diff", "左の差分は変わらない");

  const pane = page.locator(".canvas-pane", { has: diff });
  await pane.getByRole("button", { exact: true, name: "コメント" }).click();
  await page.getByRole("textbox", { name: "コメントを書く" }).fill("なぜ速くなりますか？");
  await page.keyboard.press("Enter");
  await until("差分にコメントが残る", async () => {
    return existsSync(log) && (await readFile(log, "utf8")).includes("なぜ速くなりますか？");
  });

  await page.keyboard.press("Escape");
  await diff.getByRole("button", { name: "search.ts の1行目にコメントする" }).click();
  await page.getByRole("textbox", { name: "コメントを書く" }).fill("この行は？");
  await page.keyboard.press("Enter");
  await until("行に付けたコメントが、行の場所と一緒に残る", async () =>
    (await readFile(log, "utf8")).includes(
      '"on":{"line":1,"path":"search.ts","side":"after"},"text":"この行は？"',
    ),
  );
  await diff.getByRole("button", { name: /^search\.ts の1行目のコメント/u }).waitFor();
  // 返事を待つ会話を残すと、後の確認で呼ぶ AI が、先にこれに応える。
  await page.getByRole("button", { name: "解決済みにする" }).click();
  await until("行の会話を解決できる", async () =>
    (await readFile(log, "utf8")).includes('"resolve":'),
  );
  await page.keyboard.press("Escape");

  await writeFile(file, text.replace("const fast = 2;", "const fast = 3;"));
  await diff.getByText("const fast = 3;").waitFor();
  assert.equal(
    await readFile(file, "utf8"),
    text.replace("const fast = 2;", "const fast = 3;"),
    "画面からは書き換えない",
  );
  await page
    .locator(".canvas-pane")
    .nth(1)
    .getByRole("button", { name: /を閉じる$/u })
    .click();
  await until("右を閉じられる", async () => (await page.locator(".canvas-pane").count()) === 1);
}
