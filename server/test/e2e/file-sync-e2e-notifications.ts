/** 別のファイルに届いた AI の返事を、ベルと音とパソコンの通知で知らせる確認。 */
import { appendFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { openNewFile, readOpenFile } from "./file-sync-e2e-open.ts";
import { until } from "./file-sync-e2e-until.ts";

export async function checkNotifications(
  page: Page,
  directory: string,
  shoot: (page: Page, name: string) => Promise<unknown>,
) {
  const log = path.join(directory, ".sagyoba/comments/asked.md.jsonl");
  await writeFile(path.join(directory, "asked.md"), "# 頼んだノート\n\n直してほしい文\n");
  await openNewFile(page, "asked.md");
  await writeFile(path.join(directory, "reading.md"), "# 読んでいるノート\n");
  await openNewFile(page, "reading.md");
  await recordAlerts(page);
  // ここまでの確認で届いた返事が残っている。
  await page.getByRole("button", { name: /^通知（未読/u }).click();
  await page.getByRole("button", { name: "すべて既読にする" }).click();
  await page.getByText("未読の返信はありません。").waitFor();
  await page.getByRole("switch", { name: /デスクトップ通知を出す$/u }).click();
  await page.keyboard.press("Escape");

  const ask = { by: "user", id: "c-ask", on: { quote: "直してほしい文" }, text: "お願い" };
  const reply = { by: "ai", name: "Aoi", reply: "c-ask", text: "直しました" };
  await appendFile(log, `${JSON.stringify(ask)}\n${JSON.stringify(reply)}\n`);
  const bell = page.getByRole("button", { name: "通知（未読1件）" });
  await bell.waitFor();
  await until("音とパソコンの通知が1回ずつ出る", async () => {
    const alerts = await page.evaluate(() => document.body.dataset.alerts);
    return alerts === "[音][Aoi から返信: 頼んだノート]";
  });

  await bell.click();
  await page.getByRole("button", { name: "すべて既読にする" }).hover();
  await shoot(page, "notifications");
  await page.getByRole("button", { name: /Aoi: 直しました/u }).click();
  await until("押すと、そのファイルを開く", async () => (await readOpenFile(page)) === "asked.md");
  await page.locator(".comment-card").getByText("直しました").waitFor();
  await until("開くと、未読の数が消える", async () => (await bell.count()) === 0);
  await shoot(page, "notification-opened");
  // 差し替えたものを元に戻し、次の確認のために、つながるまで待つ。
  await page.reload();
  await page.getByRole("button", { name: "AI を接続" }).waitFor();
}

/** 鳴った音と出た通知を、順に残す。ほかの画面を見ていることにする。 */
async function recordAlerts(page: Page) {
  await page.evaluate(() => {
    document.body.dataset.alerts = "";
    document.hasFocus = () => false;
    window.AudioContext = new Proxy(window.AudioContext, {
      construct: (RealAudio) => {
        document.body.dataset.alerts += "[音]";
        return new RealAudio();
      },
    });
  });
  await page.evaluate(() => {
    class FakeNotification extends EventTarget {
      static readonly permission = "granted";
      static readonly requestPermission = () => Promise.resolve("granted");
      constructor(title: string) {
        super();
        document.body.dataset.alerts += `[${title}]`;
      }
    }
    Object.assign(window, { Notification: FakeNotification });
  });
}
