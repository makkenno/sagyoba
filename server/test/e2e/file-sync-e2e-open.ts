import assert from "node:assert/strict";
import type { Page } from "playwright";

/** 開いているファイルの名前。 */
export const readOpenFile = (page: Page) =>
  page.locator(".diagram-list-item-selected").evaluate((item: HTMLElement) => item.dataset.file);

/** 新しいファイルができても見ているページは変わらないことを確かめてから、一覧の新着の印から開く。 */
export async function openNewFile(page: Page, name: string): Promise<void> {
  const item = page.locator(`.diagram-list-item[data-file="${name}"]`);
  await item.getByText("新着", { exact: true }).waitFor();
  assert.notEqual(await readOpenFile(page), name, "新しいファイルへ勝手に移らない");
  await item.click();
  await item.getByText("新着", { exact: true }).waitFor({ state: "detached" });
}
