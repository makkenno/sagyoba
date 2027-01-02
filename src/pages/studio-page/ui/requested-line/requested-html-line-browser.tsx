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
} from "./requested-line-harness";

const toHtml = (text: string) => {
  const document: HtmlDocument = { ...common, text, type: "html" };
  return <HtmlDocumentView answers={answers} document={document} onOpenFile={() => false} />;
};

/** 長いコードの中の words が、枠の中で見えているか。 */
function isLetterShown(container: HTMLElement, words: string): boolean {
  const view = container.querySelector("iframe")?.contentWindow;
  const code = view?.document.querySelector("pre")?.firstChild;
  if (!view || !code) return false;
  const range = view.document.createRange();
  range.setStart(code, String(code.nodeValue).indexOf(words));
  const [{ bottom, top }] = range.getClientRects();
  return top >= 0 && bottom <= view.innerHeight;
}

async function waitForPaint(): Promise<void> {
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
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
