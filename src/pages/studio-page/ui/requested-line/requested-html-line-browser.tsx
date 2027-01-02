import { expect, it } from "vite-plus/test";
import type { HtmlDocument } from "../../../../entities/flowchart";
import { HtmlDocumentView } from "../html-document/html-document-view";
import {
  answers,
  common,
  countTo,
  findColored,
  isShown,
  renderRequested,
  waitForPaint,
} from "./requested-line-harness";

const toHtml = (text: string) => {
  const document: HtmlDocument = { ...common, text, type: "html" };
  return <HtmlDocumentView answers={answers} document={document} onOpenFile={() => false} />;
};

/** コードの中の words の1文字目の、枠の中での場所。 */
function readLetter(container: HTMLElement, words: string): DOMRect | undefined {
  const page = container.querySelector("iframe")?.contentDocument;
  const code = page?.querySelector("pre")?.firstChild;
  if (!page || !code) return undefined;
  const range = page.createRange();
  const start = String(code.nodeValue).indexOf(words);
  range.setStart(code, start);
  range.setEnd(code, start + 1);
  return range.getBoundingClientRect();
}

/** 長いコードの中の words が、枠の中で見えているか。 */
function isLetterShown(container: HTMLElement, words: string): boolean {
  const { bottom = -1, top = -1 } = readLetter(container, words) ?? {};
  return top >= 0 && bottom <= (container.querySelector("iframe")?.clientHeight ?? 0);
}

/** words が、中だけスクロールする枠の中で見えているか。 */
function isInBox(container: HTMLElement, words: string): boolean {
  const box = container.querySelector("iframe")?.contentDocument?.querySelector("pre");
  const place = readLetter(container, words);
  if (!box || !place) return false;
  const { bottom, left, right, top } = box.getBoundingClientRect();
  const isInside = place.top >= top && place.bottom <= bottom;
  return isInside && place.left >= left && place.right <= right;
}

const filler = countTo(100)
  .map((number) => `<p>${number}番の段落</p>\n`)
  .join("");
const htmlText = `<!doctype html>
<html><head><title>記録</title><style>p { margin: 20px }</style></head><body>
<p>りんご</p>
${filler}<p>甘い <b>みかん</b></p><p>同じ行の、別の文</p>
${filler}<details><summary>詳しく</summary>
<p>隠れた桃</p></details>
<pre>${countTo(200)
  .map((number) => `コード${number}番`)
  .join("\n")}</pre>
${filler}</body></html>`;

it("shows the words of a page, also in closed details and in long code", async () => {
  const { container, show } = await renderRequested(htmlText, "みかん", toHtml);
  await expect.poll(() => isShown(container, "みかん")).toBe(true);
  expect(findColored(container).map(({ tagName }) => tagName)).toStrictEqual(["B"]);
  show("別の文");
  await expect.poll(() => isShown(container, "同じ行の、別の文")).toBe(true);
  show("隠れた桃");
  await expect.poll(() => isShown(container, "隠れた桃")).toBe(true);
  show("りんご");
  await expect.poll(() => isShown(container, "りんご")).toBe(true);

  show("コード150番");
  await expect.poll(() => isLetterShown(container, "コード150番")).toBe(true);
  expect(findColored(container).map(({ tagName }) => tagName)).toStrictEqual(["PRE"]);
});

it("stays where the person reads when the page is written again", async () => {
  const { container, receive } = await renderRequested(htmlText, "みかん", toHtml);
  await expect.poll(() => isShown(container, "みかん")).toBe(true);
  const view = () => container.querySelector("iframe")?.contentWindow;
  view()?.scrollTo({ behavior: "instant", top: 50 });
  // 動かした場所は、次に描くときに届く scroll の知らせで覚える。
  await waitForPaint();
  receive(htmlText.replace("りんご", "ぶどう"));
  await expect.poll(() => view()?.document.body.textContent.includes("ぶどう")).toBe(true);
  await expect.poll(() => view()?.scrollY).toBe(50);
});

it("scrolls inside a box of the page too", async () => {
  const lines = countTo(300).map((number) => `コード${number}番`);
  const style = "height: 200px; width: 300px; overflow: auto";
  const text = `${filler}<pre style="${style}">${lines.join("\n")}${"　".repeat(100)}右端</pre>\n${filler}`;
  const { container, show } = await renderRequested(text, "コード250番", toHtml);
  await expect.poll(() => isInBox(container, "コード250番")).toBe(true);
  expect(isLetterShown(container, "コード250番")).toBe(true);
  show("右端");
  await expect.poll(() => isInBox(container, "右端")).toBe(true);
});

it("leaves details closed for the words of its summary", async () => {
  const text = `${filler}<details><summary>見出しの桃</summary>\n<p>中身</p></details>`;
  const { container } = await renderRequested(text, "見出しの桃", toHtml);
  await expect.poll(() => isShown(container, "見出しの桃")).toBe(true);
  expect(container.querySelector("iframe")?.contentDocument?.querySelector("[open]")).toBeNull();
});

it("shows words right after the title, without any tag around them", async () => {
  const text = `<title>記録</title>\nはじめの文\n${filler}`;
  const { container } = await renderRequested(text, "はじめの文", toHtml);
  await expect
    .poll(() => findColored(container).map(({ tagName }) => tagName))
    .toStrictEqual(["BODY"]);
});
