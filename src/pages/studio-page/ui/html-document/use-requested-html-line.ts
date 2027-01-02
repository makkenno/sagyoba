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
  // 長いコードのように、要素が入りきらないときは、その文字まで動かす。CSS で隠した文には、場所がない。
  if (letter.getBoundingClientRect().height === 0) return;
  for (let box: Element | null = element; box !== null; box = box.parentElement) {
    const { overflowX, overflowY } = view.getComputedStyle(box);
    if (/auto|scroll/u.test(`${overflowX} ${overflowY}`)) {
      scrollToLetter(box, letter, box.getBoundingClientRect());
    }
  }
  scrollToLetter(view, letter, new DOMRect(0, 0, view.innerWidth, view.innerHeight));
}

/** 文字が frame の外にあるときだけ、真ん中に来るように動かす。 */
function scrollToLetter(target: Element | Window, letter: Range, frame: DOMRect): void {
  const { bottom, left, right, top } = letter.getBoundingClientRect();
  const isInX = left >= frame.left && right <= frame.right;
  const isInY = top >= frame.top && bottom <= frame.bottom;
  target.scrollBy({
    behavior: "instant",
    left: isInX ? 0 : left - (frame.left + frame.right) / 2,
    top: isInY ? 0 : top - (frame.top + frame.bottom) / 2,
  });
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
  let restLength = listTexts(marked)
    .filter((text) => text.compareDocumentPosition(comment) === Node.DOCUMENT_POSITION_FOLLOWING)
    .reduce((sum, { nodeValue }) => sum + (nodeValue ?? "").length, 0);
  for (const text of listTexts(page)) {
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

/** ページの文字。足した style が文の前にも後ろにも来るので、style の中は数えない。 */
function listTexts(page: Document): readonly Node[] {
  return listNodes(page, NodeFilter.SHOW_TEXT).filter(
    ({ parentElement }) => parentElement?.localName !== "style",
  );
}

function listNodes(page: Document, kind: number): readonly Node[] {
  const nodes: Node[] = [];
  const walker = page.createTreeWalker(page, kind);
  while (walker.nextNode() !== null) nodes.push(walker.currentNode);
  return nodes;
}

/** 折りたたんだ所の中なら、開いて見せる。いつも見えている見出しの文なら、開かない。 */
function openDetails(element: Element): void {
  const details = element.closest("details");
  if (details === null) return;
  if (element.closest("summary")?.parentElement !== details) details.open = true;
  if (details.parentElement !== null) openDetails(details.parentElement);
}
