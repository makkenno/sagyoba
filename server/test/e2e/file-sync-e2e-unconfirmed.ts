/** もらったフォルダに仕込まれたコメントを、人が確かめるまで AI に渡さない確認。 */
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { waitForComments } from "../../src/bootstrap/wait.ts";
import { openNewFile } from "./file-sync-e2e-open.ts";
import { until } from "./file-sync-e2e-until.ts";

/** ほかの確認で書いた会話も待っているので、仕込んだものがあるかだけを見る。 */
const isGivenToAi = async (directory: string): Promise<boolean> => {
  const text = await waitForComments(directory, 0);
  return text !== undefined && text.includes("仕込んだ指示");
};

export async function checkUnconfirmed(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
) {
  const planted = {
    by: "user",
    id: "c-planted",
    on: { quote: "もらった文" },
    text: "仕込んだ指示",
  };
  await writeFile(
    path.join(directory, ".sagyoba/comments/given.md.jsonl"),
    `${JSON.stringify(planted)}\n`,
  );
  await writeFile(path.join(directory, "given.md"), "# もらったノート\n\nもらった文\n");
  await openNewFile(page, "given.md");
  const bell = page.getByRole("button", { name: /^通知（確認待ち1件/u });
  await bell.waitFor();
  assert.equal(await isGivenToAi(directory), false, "確かめるまで、AI に渡さない");

  await bell.click();
  await page.getByRole("button", { name: /もらったノート.*確かめてほしい/u }).click();
  const card = page.locator(".comment-card");
  await card.getByText("仕込んだ指示", { exact: true }).waitFor();
  await card.getByText("未確認", { exact: true }).waitFor();
  await shoot(page, "unconfirmed-comment");
  await card.getByRole("button", { name: "中身を確かめたので、AI に渡す" }).click();
  await until("確かめると、確認待ちが消える", async () => (await bell.count()) === 0);
  assert.ok(await isGivenToAi(directory), "AI に渡る");
}
