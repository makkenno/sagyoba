/**
 * readme.md に載せる画像を assets/ に作り直す。
 *
 *   pnpm build && pnpm build:cli && node scripts/readme-images.ts
 *
 * - 配布するコマンドを、一時フォルダの見本で動かして撮る。ホームも一時フォルダにして、普段の設定に触れない。
 * - 人のコメントは画面から書き、AI の返事と図の直しは、AI がするのと同じようにファイルへ書く。
 */
import { once } from "node:events";
import { appendFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { chromium, type Page } from "playwright";
import { executablePath, readUrl, root, runCli, waitForThread } from "./readme-cli.ts";
import { samples, type Sample } from "./readme-samples.ts";

const assets = path.join(root, "assets");
const viewport = { height: 680, width: 1200 };

const browser = await chromium.launch({ executablePath });
try {
  await mkdir(assets, { recursive: true });
  await captureLogo();
  await Promise.all(samples.map((sample, index) => captureSample(sample, 4790 + index)));
} finally {
  await browser.close();
}

async function captureLogo() {
  const svg = await readFile(path.join(root, "public/favicon.svg"), "utf8");
  const page = await browser.newPage({ viewport: { height: 256, width: 256 } });
  await page.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`);
  await page.screenshot({ omitBackground: true, path: path.join(assets, "logo.png") });
  await page.close();
}

async function captureSample(sample: Sample, port: number) {
  const home = await mkdtemp(path.join(os.tmpdir(), "sagyoba-readme-"));
  const folder = path.join(home, "my-app/diagrams");
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, sample.diagramFile), sample.before);
  await writeFile(path.join(folder, sample.boardFile), sample.board);
  const cli = runCli(home, folder, "--port", String(port), "--no-open");
  const context = await browser.newContext({
    colorScheme: "light",
    deviceScaleFactor: 1.5,
    locale: sample.locale,
    viewport,
  });
  let waiting: ReturnType<typeof runCli> | undefined;
  try {
    const page = await context.newPage();
    await page.goto(await readUrl(cli.stdout));
    await askAndAnswer(page, folder, sample);
    // 返事を終えた AI が、次のコメントを待っている状態にする。
    waiting = runCli(home, "wait", folder, "--name", "Claude");
    // 変わった所の光と、知らせが消えるのも待つ。
    await page.waitForTimeout(8000);
    await page.screenshot({ path: path.join(assets, `diagram-${sample.name}.png`) });
    await captureBoard(page, sample);
  } finally {
    waiting?.kill("SIGINT");
    await context.close();
    const exited = once(cli, "exit");
    cli.kill("SIGINT");
    await exited;
    await rm(home, { force: true, recursive: true });
  }
}

async function askAndAnswer(page: Page, folder: string, sample: Sample) {
  await openFile(page, sample.diagramFile);
  await page.getByRole("button", { exact: true, name: sample.commentButton }).click();
  await page.locator('.react-flow__node[data-id="pay"]').click();
  await page.getByRole("textbox", { name: sample.commentBox }).fill(sample.question);
  await page.keyboard.press("Enter");

  const log = path.join(folder, `.sagyoba/comments/${sample.diagramFile}.jsonl`);
  const thread = await waitForThread(page, log);
  await writeFile(path.join(folder, sample.diagramFile), sample.after);
  await page.locator('.react-flow__node[data-id="retry"]').waitFor();
  const reply = { at: new Date().toISOString(), by: "ai", name: "Claude", reply: thread };
  await appendFile(log, `${JSON.stringify({ ...reply, text: sample.answer })}\n`);
  await page.getByText(sample.answer).first().waitFor();
}

async function captureBoard(page: Page, sample: Sample) {
  await openFile(page, sample.boardFile);
  await page.setViewportSize({ ...viewport, height: 440 });
  await page.mouse.move(700, 420);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(assets, `kanban-${sample.name}.png`) });
}

async function openFile(page: Page, file: string) {
  await page.locator(`.diagram-list-item[data-file="${file}"]`).click();
  await page.waitForTimeout(1000);
}
