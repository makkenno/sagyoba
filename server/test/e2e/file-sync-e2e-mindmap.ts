/** マインドマップの、ファイル同期とコメントの確認。 */
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { Page } from "playwright";
import { openNewFile } from "./file-sync-e2e-open.ts";
import { until } from "./file-sync-e2e-until.ts";

const text = "mindmap\n  %% 説明\n  カフェ\n    メニュー\n      ゆず茶\n    お店\n      メニュー\n";

/** AI の書き換えが画面に出て、画面で足した枝とコメントがファイルに書かれる。 */
export async function checkMindmap(page: Page, directory: string): Promise<void> {
  const file = path.join(directory, "map.mmd");
  const read = () => readFile(file, "utf8");
  const branch = (label: string) =>
    page.locator(".mindmap-branch", { has: page.getByText(label, { exact: true }) });
  await writeFile(file, text);
  await openNewFile(page, "map.mmd");
  await branch("ゆず茶").waitFor();
  assert.equal(await read(), text, "開いただけでは書き換えない");

  await writeFile(file, `${text}    お知らせ\n`);
  await branch("お知らせ").waitFor();
  const animation = await branch("お知らせ").evaluate(
    (element) => getComputedStyle(element).animationName,
  );
  assert.match(animation, /file-changed/u, "AI が足した枝が光る");

  await branch("お知らせ").click();
  await page.keyboard.press("Tab");
  await page.keyboard.type("春の限定(桜)");
  await page.keyboard.press("Enter");
  await until("画面で足した枝が、ファイルに書かれる", async () => {
    return (await read()).includes('    お知らせ\n      ["春の限定(桜)"]');
  });
  assert.ok((await read()).includes("%% 説明"), "コメントの行が残る");

  await page.getByRole("button", { name: "コメント", exact: true }).first().click();
  await branch("メニュー").last().click();
  await page.getByRole("textbox", { name: "コメントを書く" }).waitFor();
  await page.keyboard.type("どのメニュー？");
  await page.keyboard.press("Enter");
  await until("同じ文の枝は、親の文を付けた名前でコメントに書かれる", async () => {
    const log = path.join(directory, ".sagyoba/comments/map.mmd.jsonl");
    return (await readFile(log, "utf8").catch(() => "")).includes('"on":"お店/メニュー"');
  });
  // 返事を待つコメントを残すと、後の確認で呼ぶ AI が、先にこちらへ返事をしに来る。
  await page.getByRole("button", { name: "解決済みにする" }).click();
  await until("枝のコメントを解決できる", async () => {
    return (await page.getByRole("button", { name: /^メニューのコメント/u }).count()) === 0;
  });
}
