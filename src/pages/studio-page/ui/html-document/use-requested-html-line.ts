import { findHtmlOffset } from "../../model/file-search/html-text";
import { showElement, useRequestedLine } from "../requested-line/use-requested-line";
import { toSafeHtml } from "./safe-html";

const mark = "sagyoba-requested-line";

/** 検索の結果の文を、枠の中のページで見せる。page は、読み終わるまで undefined。 */
export function useRequestedHtmlLine(page: Document | undefined, html: string): void {
  useRequestedLine((lineNumber, words) => {
    const offset = findHtmlOffset(html, lineNumber, words);
    const letter = page && offset !== undefined ? findLetter(page, html, offset) : undefined;
    if (letter !== undefined) showLetter(letter);
    return () => {};
  }, page !== undefined);
}

/** 文字を画面に入れ、その文字のある要素に色を付ける。 */
function showLetter(letter: Range): void {
  const element = letter.startContainer.parentElement;
  const view = element?.ownerDocument.defaultView;
  if (!element || !view) return;
  openDetails(element);
  showElement(element.closest("select, svg") ?? element);
  // 長いコードのように、画面に入りきらない要素では、その文字まで動かす。
  const { bottom, height, top } = letter.getBoundingClientRect();
  if (height === 0 || (top >= 0 && bottom <= view.innerHeight)) return;
  view.scrollBy({ behavior: "instant", top: top - view.innerHeight / 2 });
}

/**
 * ファイルの文字の位置に当たる、ページの文字。
 * ブラウザは、読んだ文がファイルのどこにあったかを教えないので、印を入れて読み直し、印までの文字の数で探す。
 */
function findLetter(page: Document, html: string, offset: number): Range | undefined {
  const marked = new DOMParser().parseFromString(
    toSafeHtml(`${html.slice(0, offset)}<!--${mark}-->${html.slice(offset)}`).html,
    "text/html",
  );
  const comment = listNodes(marked, NodeFilter.SHOW_COMMENT).find(
    ({ nodeValue }) => nodeValue === mark,
  );
  if (comment === undefined) return undefined;
  const before = marked.createRange();
  before.setEndBefore(comment);
  let restLength = before.toString().length;
  for (const text of listNodes(page, NodeFilter.SHOW_TEXT)) {
    const { length } = text.nodeValue ?? "";
    if (restLength < length) {
      const letter = page.createRange();
      letter.setStart(text, restLength);
      letter.setEnd(text, restLength + 1);
      return letter;
    }
    restLength -= length;
  }
  return undefined;
}

function listNodes(page: Document, kind: number): readonly Node[] {
  const nodes: Node[] = [];
  const walker = page.createTreeWalker(page, kind);
  while (walker.nextNode() !== null) nodes.push(walker.currentNode);
  return nodes;
}

/** 折りたたんだ所の中なら、開いて見せる。 */
function openDetails(element: Element): void {
  const details = element.closest("details");
  if (details === null) return;
  details.open = true;
  if (details.parentElement !== null) openDetails(details.parentElement);
}
