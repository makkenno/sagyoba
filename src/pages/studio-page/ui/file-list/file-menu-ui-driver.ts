import { page } from "vite-plus/test/browser/context";

/** 一覧の行の「…」から、ファイルの操作を選ぶ。 */
export async function chooseFileAction(
  title: string,
  action: "削除" | "右に並べて開く" | "複製",
): Promise<void> {
  await page.getByRole("button", { exact: true, name: `「${title}」の操作` }).click();
  await page.getByRole("menuitem", { exact: true, name: action }).click();
}
