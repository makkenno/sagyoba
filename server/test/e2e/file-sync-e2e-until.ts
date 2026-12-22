import { setTimeout as sleep } from "node:timers/promises";

/** 成り立つまで待つ。10秒で成り立たなければ失敗にする。 */
export async function until(label: string, check: () => Promise<boolean> | boolean): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    // oxlint-disable-next-line no-await-in-loop
    if (await check()) {
      process.stdout.write(`ok: ${label}\n`);
      return;
    }
    // oxlint-disable-next-line no-await-in-loop
    await sleep(25);
  }
  throw new Error(`時間切れ: ${label}`);
}

export { setTimeout as sleep } from "node:timers/promises";
