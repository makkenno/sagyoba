/** はじめて使う人の体験の確認。AI の質問に答えると、待っていた AI に届き、図が直る。 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { appendFile, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { text } from "node:stream/consumers";
import type { Page } from "playwright";
import { toCommentPath } from "#shared/sync-protocol.ts";
import { tutorialNames } from "../../src/modules/guide/public.ts";
import { cliPath } from "./e2e-servers.ts";
import { until } from "./file-sync-e2e-until.ts";

const {
  board: boardTutorialFileName,
  diagram: tutorialFileName,
  material: materialTutorialFileName,
} = tutorialNames.ja;

const startWaiting = (directory: string) =>
  spawn(process.execPath, [cliPath, "wait", directory], { stdio: ["ignore", "pipe", "inherit"] });

export async function checkTutorial(page: Page, directory: string) {
  const item = (name: string) => page.locator(`.diagram-list-item[data-file="${name}"]`);
  await until("一覧に、チュートリアルが番号の順に並ぶ", async () => {
    const names = await page
      .locator(".diagram-list-item")
      .evaluateAll((items) => items.map((element) => element.dataset.file));
    const tutorials = [tutorialFileName, boardTutorialFileName, materialTutorialFileName];
    return JSON.stringify(names) === JSON.stringify(tutorials);
  });
  const opened = page.locator(".diagram-list-item-selected");
  await until("はじめに、チュートリアル 1 が開く", async () => (await opened.count()) > 0);
  assert.equal(await opened.getAttribute("data-file"), tutorialFileName);
  const start = page.getByText("注文の流れを図にしました。");
  await until("はじめてのフォルダで、AI の説明が出る", async () => (await start.count()) > 0);
  const guide = await readFile(path.join(directory, ".sagyoba/README.md"), "utf8");
  assert.ok(guide.includes(`node '${cliPath}' 'wait' '${directory}'`), "待つコマンドが説明にある");
  const waiting = startWaiting(directory);

  const status = (name: string) => page.getByRole("button", { exact: true, name });
  await until("AI が待っていることが画面に出る", () => status("AI が待っています").isVisible());
  await page.getByRole("button", { name: /^ない（?.*のコメント/u }).click();
  await page.getByRole("textbox", { name: "返信する" }).fill("直して");
  await page.keyboard.press("Enter");
  const line = await text(waiting.stdout);
  assert.ok(line.includes(`"file":"${tutorialFileName}"`), "待っていた AI に返事が届く");
  assert.ok(line.includes('"text":"直して"'));

  await until("コメントを受け取ると、対応中に変わる", () => status("AI が対応中です").isVisible());

  const diagram = path.join(directory, tutorialFileName);
  const before = await readFile(diagram, "utf8");
  await writeFile(diagram, before.replace("|ない| ship", "|ない| restock[取り寄せる]"));
  await appendFile(
    path.join(directory, toCommentPath(tutorialFileName)),
    `${JSON.stringify({ by: "ai", reply: "tutorial-question", text: "直しました。" })}\n`,
  );
  await until("図が直り、AI の返事が届く", async () => {
    const box = page.locator('.react-flow__node[data-id="restock"]');
    return (await box.count()) === 1 && (await page.getByText("直しました。").count()) > 0;
  });
  await item(boardTutorialFileName).click();
  await checkBoardTutorial(page, directory);
  await item(materialTutorialFileName).click();
  await checkMaterialTutorial(page, directory);
}

/** カードのコメントに返事をすると、待っていた AI に届き、カードが「完了」へ動く。 */
async function checkBoardTutorial(page: Page, directory: string) {
  const card = "検索結果の並び順を決める";
  const waiting = startWaiting(directory);
  await page.getByRole("region", { name: "未着手" }).getByText(card).waitFor();
  await page.getByRole("button", { name: new RegExp(`^${card}のコメント`, "u") }).click();
  await page.getByRole("textbox", { name: "返信する" }).fill("お願い");
  await page.keyboard.press("Enter");
  const line = await text(waiting.stdout);
  assert.ok(line.includes(`"file":"${boardTutorialFileName}"`), "待っていた AI に頼みごとが届く");
  assert.ok(line.includes(`"on":"${card}"`), "どのカードかが分かる");

  const file = path.join(directory, boardTutorialFileName);
  const before = await readFile(file, "utf8");
  const without = before.replace(`- [ ] ${card}\n`, "");
  await writeFile(
    file,
    without.replace("## 完了\n\n", `## 完了\n\n- [x] ${card}\n  新しい順にする。\n`),
  );
  // 返事をしないと、次に待つ AI に、同じ頼みごとがまた届く。
  await appendFile(
    path.join(directory, toCommentPath(boardTutorialFileName)),
    `${JSON.stringify({ by: "ai", reply: "tutorial-board", text: `新しい順にしました。次は[チュートリアル 3](${materialTutorialFileName})です。` })}\n`,
  );
  const done = page.getByRole("region", { name: "完了" });
  await until("カードが「完了」へ動き、結果がメモに出る", () =>
    done.getByText("新しい順にする。").isVisible(),
  );
  const pin = done.getByRole("button", { name: new RegExp(`^${card}のコメント`, "u") });
  await until("動いても、頼んだカードにコメントの印が残る", () => pin.isVisible());
  await page.getByRole("link", { name: "チュートリアル 3" }).click();
  const material = page.getByText("2段階認証のしくみを、HTML のページで説明して");
  await until("返事のリンクから、次のチュートリアルが開く", () => material.isVisible());
}

/** 例の文を選んで頼むと、待っていた AI に届き、AI が作った資料を一覧から開ける。 */
async function checkMaterialTutorial(page: Page, directory: string) {
  const request = "2段階認証のしくみを、HTML のページで説明して";
  const note = page.getByRole("textbox", { name: "Markdown" });
  const waiting = startWaiting(directory);
  await note.getByText(request).selectText();
  await page.getByRole("button", { name: "選んだ文にコメントする" }).click({ delay: 200 });
  await page.getByRole("textbox", { name: "コメントを書く" }).fill("作って");
  await page.keyboard.press("Enter");
  const line = await text(waiting.stdout);
  assert.ok(
    line.includes(`"file":"${materialTutorialFileName}"`),
    "待っていた AI に頼みごとが届く",
  );
  assert.ok(line.includes(request), "どの資料かが分かる");

  const name = "2段階認証のしくみ.html";
  await writeFile(path.join(directory, name), "<title>2段階認証</title><p>本人かを2回確かめる</p>");
  const made = page.locator(`.diagram-list-item[data-file="${name}"]`);
  await until("AI が作った資料が一覧に出る", () => made.isVisible());
  await made.click();
  const body = page.frameLocator("iframe").getByText("本人かを2回確かめる");
  await until("AI が作った資料を開ける", () => body.isVisible());
}
