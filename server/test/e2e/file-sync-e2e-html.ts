/** AI が作った HTML の確認。見るだけで、プログラムは動かず、文にコメントできる。 */
import assert from "node:assert/strict";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { appendFile, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import type { FrameLocator, Page } from "playwright";
import { checkAnswers } from "./file-sync-e2e-answers.ts";
import { checkDiff, checkDiffRequest, checkExplanationRequest } from "./file-sync-e2e-diff.ts";
import { openNewFile } from "./file-sync-e2e-open.ts";
import { until } from "./file-sync-e2e-until.ts";

const toText = (outside: string) => `<!doctype html>
<html><head><title>注文の説明</title>
<meta http-equiv="refresh" content="0;url=${outside}/moved">
<link rel="stylesheet" href="${outside}/style.css">
<style>@import url("${outside}/import.css"); h1 { color: rgb(1, 2, 3); } .tall { height: 2000px; background: url("${outside}/background.png"); }</style></head>
<body onload="document.body.dataset.ran = 'yes'">
<h1>注文の流れ</h1>
<p>在庫が<b>あれば</b>、その日に
発送します。</p>
<a href="order.mmd">注文の図</a> <a href="#end">終わりへ</a>
<script>document.body.dataset.ran = "yes";</script>
<img src="${outside}/track.png" alt="">
<div class="tall"></div><p id="end">終わり</p></body></html>
`;

export async function checkHtml(page: Page, directory: string) {
  const file = path.join(directory, "page.html");
  const log = path.join(directory, ".sagyoba/comments/page.html.jsonl");
  const outside = await startOutside();
  const text = toText(outside.url);
  await writeFile(file, text);
  await openNewFile(page, "page.html");
  const frame = page.frameLocator(".html-document iframe");
  const heading = frame.getByRole("heading", { name: "注文の流れ" });
  await until("一覧から HTML を開ける", async () => (await heading.count()) === 1);
  assert.equal(
    await heading.evaluate((element) => getComputedStyle(element).color),
    "rgb(1, 2, 3)",
    "書いた CSS が効く",
  );
  assert.equal(await frame.locator("body[data-ran]").count(), 0, "JavaScript は動かない");
  await page.getByText("JavaScript と、外から読み込む部品は動きません").waitFor();

  await commentOnSelection(page, frame);
  await until("選んだ文がコメントに残る", async () => {
    return (
      existsSync(log) &&
      (await readFile(log, "utf8")).includes('"quote":"在庫があれば、その日に 発送"')
    );
  });
  await checkUnread(page, log);
  await checkMark(page, frame);

  await frame.getByRole("link", { name: "終わりへ" }).click();
  await frame.getByText("終わり", { exact: true }).waitFor();
  await until("ページの中のリンクで移る", async () => {
    return (await frame.locator("html").evaluate((root) => root.scrollTop)) > 500;
  });
  await writeFile(file, text.replace("注文の流れ", "新しい流れ"));
  await frame.getByRole("heading", { name: "新しい流れ" }).waitFor();
  await until("AI が直しても、読んでいた所に残る", async () => {
    return (await frame.locator("html").evaluate((root) => root.scrollTop)) > 500;
  });
  assert.equal(await readFile(file, "utf8"), text.replace("注文の流れ", "新しい流れ"));
  assert.deepEqual(outside.received, [], "外へは何も届かない");
  // 受け手が働いていることも確かめる。
  await fetch(`${outside.url}/check`);
  assert.deepEqual(outside.received, ["/check"]);
  outside.stop();

  await frame.getByRole("link", { name: "注文の図" }).click();
  await until("HTML のリンクから図を開ける", async () => {
    const name = page.locator(".diagram-list-item-selected");
    return (await name.evaluate((item: HTMLElement) => item.dataset.file)) === "order.mmd";
  });
  await checkAnswers(page, directory);
  await checkDiff(page, directory);
  await checkDiffRequest(page, directory);
  await checkExplanationRequest(page, directory);
}

/** HTML が外へ読みに行ったら、届いた場所を覚えるサーバー。 */
async function startOutside() {
  const received: string[] = [];
  const server = createServer((request, response) => {
    received.push(request.url ?? "");
    response.end();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(typeof address === "object" && address !== null);
  return {
    received,
    stop: () => {
      server.close();
      server.closeAllConnections();
    },
    url: `http://127.0.0.1:${address.port}`,
  };
}

/** 文を選ぶと、そばにボタンが出る。 */
async function commentOnSelection(page: Page, frame: FrameLocator) {
  await frame
    .locator("p")
    .first()
    .evaluate((paragraph) => {
      const { ownerDocument } = paragraph;
      const last = paragraph.lastChild;
      if (last === null || paragraph.firstChild === null) return;
      const range = ownerDocument.createRange();
      range.setStart(paragraph.firstChild, 0);
      range.setEnd(last, "、その日に\n発送".length);
      ownerDocument.getSelection()?.removeAllRanges();
      ownerDocument.getSelection()?.addRange(range);
      ownerDocument.dispatchEvent(new PointerEvent("pointerup"));
    });
  await page.getByRole("button", { name: "選んだ文にコメントする" }).click({ delay: 200 });
  const form = page.getByRole("textbox", { name: "コメントを書く" });
  await form.fill("その日とは？");
  await form.press("Enter");
}

/** 閉じているあいだに届いた AI の返事は、開くまで知らせる。 */
async function checkUnread(page: Page, log: string) {
  const id = /"id":"(?<id>[^"]+)"/u.exec(await readFile(log, "utf8"))?.groups?.id ?? "";
  const close = page.getByRole("button", { name: "コメントを閉じる" });
  await close.click();
  await appendFile(log, `{"by":"ai","reply":"${id}","text":"注文した日のことです"}\n`);
  const notice = page.getByRole("button", { name: /AI から返信/u });
  await notice.waitFor();
  await until("タブの名前に、届いた数が出る", async () => {
    return /^\(\d+\) /u.test(await page.title());
  });
  assert.equal(await page.locator(".diagram-list-item-selected .diagram-list-unread").count(), 1);
  await notice.click();
  await page
    .getByRole("region", { name: /^コメント: /u })
    .getByText("注文した日のことです")
    .waitFor();
  await close.click();
  await until("見た返事は、もう知らせない", async () => {
    return (
      (await notice.count()) === 0 &&
      (await page.locator(".diagram-list-item-selected .diagram-list-unread").count()) === 0
    );
  });
}

/** 目印を押すと、会話が開く。 */
async function checkMark(page: Page, frame: FrameLocator) {
  await frame
    .locator("p")
    .first()
    .click({ position: { x: 20, y: 10 } });
  await page
    .getByRole("region", { name: /^コメント: /u })
    .getByText("その日とは？")
    .waitFor();
  await page.getByRole("button", { name: "コメントを閉じる" }).click();
}
