import type { CommentedText, QuotedText, QuoteSelection } from "./commented-text";
import { findPlace, toSurroundings } from "./quote-places";

/** 1文字の場所。at は、ページの文の中での位置。 */
type TextPlace = { readonly at: number; readonly node: Node; readonly offset: number };
type MarkedQuote = { readonly id: string | undefined; readonly range: Range };
type MarkedPage = { readonly key: string; readonly marks: readonly MarkedQuote[] };

const markedPages = new WeakMap<Document, MarkedPage>();

export function readHtmlSelection(frame: HTMLIFrameElement): QuoteSelection | undefined {
  const page = frame.contentDocument;
  const selection = page?.getSelection();
  if (!page || !selection || selection.rangeCount === 0) return undefined;
  const range = selection.getRangeAt(0);
  const box = [...range.getClientRects()].at(-1);
  const quote = selection.toString().replaceAll(/\s+/gu, " ").trim();
  if (box === undefined || quote === "") return undefined;
  const { x, y } = frame.getBoundingClientRect();
  return {
    ...readSurroundings(page, range, quote),
    bottom: y + box.bottom,
    quote,
    top: y + box.top,
    x: x + box.right,
  };
}

/** 選んでいる文の、前後の文。 */
function readSurroundings(page: Document, range: Range, quote: string) {
  const { letters, places, text } = readPage(page);
  const start = places.findIndex(({ node, offset }) => range.comparePoint(node, offset) >= 0);
  const end = start + toLetters(quote).length;
  const isAt = (quoted: QuotedText) => findLetters(letters, quoted) === start;
  const surroundings = toSurroundings(
    toOneLine(text.slice(0, places.at(start)?.at)),
    toOneLine(text.slice((places.at(end - 1)?.at ?? text.length) + 1)),
    (found) => isAt({ ...found, quote }),
  );
  return { ...surroundings, isAt };
}

export function selectHtmlQuote(frame: HTMLIFrameElement, quoted: QuotedText): void {
  const page = readLoadedPage(frame);
  const range = page === undefined ? undefined : findQuote(page, quoted);
  range?.startContainer.parentElement?.scrollIntoView({ block: "center" });
}

/** 枠の中のページ。読み込みの途中では body がまだないことがあるので、終わるまでは undefined。 */
function readLoadedPage({ contentDocument }: HTMLIFrameElement): Document | undefined {
  return contentDocument === null || contentDocument.readyState === "loading"
    ? undefined
    : contentDocument;
}

/** 文に目印を付ける。HTML の中身は書き換えない。 */
export function markHtmlQuotes(frame: HTMLIFrameElement, comments: readonly CommentedText[]): void {
  const page = readLoadedPage(frame);
  const view = page?.defaultView;
  const key = JSON.stringify(comments);
  if (page === undefined || !view || markedPages.get(page)?.key === key) return;
  const marks = comments.flatMap(({ id, ...quoted }) => {
    const range = findQuote(page, quoted);
    return range === undefined ? [] : [{ id, range }];
  });
  markedPages.set(page, { key, marks });
  view.CSS.highlights.set("commented", new view.Highlight(...marks.map(({ range }) => range)));
}

/** その位置にある目印の、会話の ID。 */
export function findHtmlCommentAt(
  frame: HTMLIFrameElement,
  { x, y }: { readonly x: number; readonly y: number },
): string | undefined {
  const page = frame.contentDocument;
  const marks = page === null ? [] : (markedPages.get(page)?.marks ?? []);
  return marks.find(({ range }) =>
    [...range.getClientRects()].some(
      ({ bottom, left, right, top }) => x >= left && x <= right && y >= top && y <= bottom,
    ),
  )?.id;
}

/**
 * 同じ文のある所。段落の切れ目や改行は、書き方によって変わるので、空白と大文字・小文字の違いは見ない。
 */
function findQuote(page: Document, quoted: QuotedText): Range | undefined {
  const { letters, places } = readPage(page);
  const start = findLetters(letters, quoted);
  if (start === -1) return undefined;
  const first = places[start];
  const last = places[start + toLetters(quoted.quote).length - 1];
  const range = page.createRange();
  range.setStart(first.node, first.offset);
  range.setEnd(last.node, last.offset + 1);
  return range;
}

function findLetters(letters: string, { after = "", before = "", quote }: QuotedText): number {
  return findPlace(letters, {
    after: toLetters(after),
    before: toLetters(before),
    quote: toLetters(quote),
  });
}

/** ページの文と、空白を除いた文と、その1文字ずつの場所。 */
function readPage(page: Document) {
  const places: TextPlace[] = [];
  let letters = "";
  let text = "";
  const walker = page.createTreeWalker(page.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const isShown = node.parentElement?.closest("style, template") === null;
    const value = isShown ? (node.nodeValue ?? "") : "";
    for (let offset = 0; offset < value.length; offset += 1) {
      const letter = toLetters(value[offset]).slice(0, 1);
      if (letter === "") continue;
      letters += letter;
      places.push({ at: text.length + offset, node, offset });
    }
    text += value;
  }
  return { letters, places, text };
}

function toOneLine(text: string): string {
  return text.replaceAll(/\s+/gu, " ");
}

function toLetters(text: string): string {
  return text.replaceAll(/\s+/gu, "").toLowerCase();
}
