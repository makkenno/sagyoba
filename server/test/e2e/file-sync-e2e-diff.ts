/** 差分の確認。見るだけで、ノートと左右に並べて開け、コメントを付けられる。 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { appendFile, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { shoot } from "./e2e-servers.ts";
import { openNewFile, readOpenFile } from "./file-sync-e2e-open.ts";
import { chooseFileAction, until } from "./file-sync-e2e-until.ts";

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
  await chooseFileAction(row, "右に並べて開く");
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
  await checkRename(page, file);
  await page
    .locator(".canvas-pane")
    .nth(1)
    .getByRole("button", { name: /を閉じる$/u })
    .click();
  await until("右を閉じられる", async () => (await page.locator(".canvas-pane").count()) === 1);
  // 名前の確認で左右を入れ替えたので、左にはメモが残っている。
  await page.locator('[data-file="PR-12.diff"]').click();
  await checkReview(page, log);
}

/** 下書きをためて、1つの依頼として頼む。 */
async function checkReview(page: Page, log: string) {
  const readLog = () => readFile(log, "utf8");
  await page.getByRole("button", { name: "search.ts の1行目にコメントする" }).click();
  await page.getByRole("textbox", { name: "コメントを書く" }).fill("名前を短くして");
  await shoot(page, "review-write");
  await page.getByRole("button", { name: "レビューに追加" }).click();
  await page.getByRole("button", { name: "レビュー中 1件" }).waitFor();
  await page.getByRole("button", { name: "search.ts の変更前の1行目にコメントする" }).click();
  await page.getByRole("textbox", { name: "コメントを書く" }).fill("消してよい？");
  await page.getByRole("button", { name: "レビューに追加" }).click();
  await page.getByRole("button", { name: "レビュー中 2件" }).waitFor();
  assert.equal((await readLog()).includes("名前を短くして"), false, "頼むまで、AI に渡さない");

  await page.reload();
  await page.getByRole("button", { name: "search.ts の1行目の下書き" }).waitFor();
  await shoot(page, "review-drafts");
  await page.getByRole("button", { name: "レビュー中 2件" }).click();
  await page.getByRole("textbox", { name: "全体への一言（任意）" }).fill("テストも足して");
  await shoot(page, "review-request");
  await page.getByRole("button", { name: "2件をまとめて頼む" }).click();
  await page.getByText("2件中 0件に AI が返信").waitFor();
  assert.equal(await page.getByRole("button", { name: /^レビュー中/u }).count(), 0);

  const request = /"id":"(?<id>[^"]+)","review":\["(?<one>[^"]+)","(?<two>[^"]+)"\]/u.exec(
    await readLog(),
  )?.groups;
  assert.ok(request !== undefined, "全体を頼む会話に、各コメントが並ぶ");
  // 返事を待つ会話を残すと、後の確認で呼ぶ AI が、先にこれに応える。
  const replies = [request.one, request.two, request.id].map(
    (reply) => `${JSON.stringify({ by: "ai", reply, text: "直しました。" })}\n`,
  );
  await appendFile(log, replies.join(""));
  await page.getByText("2件中 2件に AI が返信").click();
  await shoot(page, "review-answered");
  await page.keyboard.press("Escape");
}

/** 左右を入れ替えて、右に出した差分と HTML の名前を、帯の上で変える。 */
async function checkRename(page: Page, file: string) {
  const title = page.locator("[data-pane=side] .canvas-pane-title");
  const rename = async (before: string, after: string) => {
    await title.getByText(before, { exact: true }).dblclick();
    await title.getByRole("textbox", { name: "名前" }).fill(after);
    await page.keyboard.press("Enter");
    await title.getByText(after, { exact: true }).waitFor();
  };
  const before = await readFile(file, "utf8");
  await page.getByRole("button", { name: "左右を入れ替える" }).click();
  await rename("検索を速くする", "検索の見直し");
  await until("右の差分の名前が、ファイルに書かれる", async () => {
    return (await readFile(file, "utf8")) === before.replace("検索を速くする", "検索の見直し");
  });

  const html = path.join(path.dirname(file), "page.html");
  const htmlBefore = await readFile(html, "utf8");
  const row = page.locator(".diagram-list-row", { has: page.locator('[data-file="page.html"]') });
  await chooseFileAction(row, "右に並べて開く");
  await rename("注文の説明", "注文 & 発送");
  await until("右の HTML の名前が、ファイルに書かれる", async () => {
    return (await readFile(html, "utf8")) === htmlBefore.replace("注文の説明", "注文 &amp; 発送");
  });
  // 一覧は更新の新しい順に並び替わる。その前に行を押すと、押す場所を決めた後に行がずれて、別のファイルが開くことがある。
  await until("名前を変えた HTML が、一覧の先頭に移る", async () => {
    const first = page.locator(".diagram-list-item[data-file]").first();
    return (await first.getAttribute("data-file")) === "page.html";
  });
}

/** 「新規作成」に PR の URL を貼ると、新しい会話で、差分を作るよう AI に頼む。 */
export async function checkDiffRequest(page: Page, directory: string) {
  const name = "shop PR 34 の差分.md";
  const log = path.join(directory, `.sagyoba/comments/${name}.jsonl`);
  await page.getByRole("button", { exact: true, name: "新規作成" }).click();
  await page.getByRole("radio", { exact: true, name: "PR の差分" }).click();
  await page
    .getByRole("textbox", { name: "PR の URL" })
    .fill("https://github.com/owner/shop/pull/34/files");
  await page.getByRole("button", { exact: true, name: "作成" }).click();

  await until("PR の URL が、AI への頼みとして残る", async () => {
    return (
      existsSync(log) &&
      (await readFile(log, "utf8")).includes('\\nhttps://github.com/owner/shop/pull/34"')
    );
  });
  assert.ok(
    (await readFile(path.join(directory, name), "utf8")).includes("<!-- sagyoba-mode: chat -->"),
    "頼んだ会話がファイルになる",
  );
  assert.equal(await readOpenFile(page), name, "頼んだ会話を開く");

  // 返事を待つ会話を残すと、後の確認で呼ぶ AI が、先にこれに応える。
  const reply = /"id":"(?<id>[^"]+)"/u.exec(await readFile(log, "utf8"))?.groups?.id;
  assert.ok(reply !== undefined, "頼みに ID が付く");
  await appendFile(log, `${JSON.stringify({ by: "ai", reply, text: "差分を作りました。" })}\n`);
  await page.getByText("差分を作りました。").first().waitFor();
}

/** 「新規作成」の「説明ページ（HTML）」に書いたことを、新しい会話で AI に頼む。 */
export async function checkExplanationRequest(page: Page, directory: string) {
  await page.getByRole("button", { exact: true, name: "新規作成" }).click();
  await page.getByRole("radio", { exact: true, name: "説明ページ（HTML）" }).click();
  const create = page.getByRole("button", { exact: true, name: "作成" });
  assert.ok(await create.isDisabled(), "説明してほしいことを書くまで作れない");
  await page
    .getByRole("textbox", { name: "何を説明してほしいですか" })
    .fill("注文の流れを説明したい。\n在庫がないときも入れて。");
  await create.click();
  await page.getByText("在庫がないときも入れて。").first().waitFor();

  // AI が名前を付けられるよう、はじめの名前のままにする。
  const pattern = /^会話(?:-\d+)?\.md$/u;
  await until("頼んだ会話を開く", async () => pattern.test((await readOpenFile(page)) ?? ""));
  const name = await readOpenFile(page);
  const log = path.join(directory, `.sagyoba/comments/${name}.jsonl`);
  await until("説明してほしいことが、AI への頼みとして残る", async () => {
    return (
      existsSync(log) &&
      (await readFile(log, "utf8")).includes(
        "HTML のページを作って、ここで見られるようにしてください。\\n\\n注文の流れを説明したい。\\n在庫がないときも入れて。",
      )
    );
  });

  // 返事を待つ会話を残すと、後の確認で呼ぶ AI が、先にこれに応える。
  const reply = /"id":"(?<id>[^"]+)"/u.exec(await readFile(log, "utf8"))?.groups?.id;
  assert.ok(reply !== undefined, "頼みに ID が付く");
  await appendFile(log, `${JSON.stringify({ by: "ai", reply, text: "ページを作りました。" })}\n`);
  await page.getByText("ページを作りました。").first().waitFor();
}
