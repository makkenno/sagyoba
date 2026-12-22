/** readme の画像と動画を撮るスクリプトで、いっしょに使う部品。 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";

export const root = path.resolve(import.meta.dirname, "..");
const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

export const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ??
  (existsSync(chromePath) ? chromePath : undefined);

/** 配布するコマンドを、ホームを一時フォルダにして動かす。 */
export function runCli(home: string, ...options: readonly string[]) {
  return spawn(process.execPath, [path.join(root, "dist-cli/cli.js"), ...options], {
    env: { ...process.env, HOME: home },
    stdio: ["ignore", "pipe", "inherit"],
  });
}

export async function waitForThread(page: Page, log: string, remaining = 50): Promise<string> {
  const text = existsSync(log) ? await readFile(log, "utf8") : "";
  const id = /"id":"(?<id>[^"]+)"/u.exec(text)?.groups?.id;
  if (id !== undefined) return id;
  if (remaining === 0) throw new Error("コメントがファイルに書かれませんでした");
  await page.waitForTimeout(100);
  return waitForThread(page, log, remaining - 1);
}

export async function readUrl(output: NodeJS.ReadableStream): Promise<string> {
  let text = "";
  for await (const chunk of output) {
    text += String(chunk);
    const url = /http:\/\/127\.0\.0\.1:\d+\/#key=[\w-]{43}/u.exec(text)?.[0];
    if (url !== undefined) return url;
  }
  throw new Error(`コマンドが起動しませんでした: ${text}`);
}
