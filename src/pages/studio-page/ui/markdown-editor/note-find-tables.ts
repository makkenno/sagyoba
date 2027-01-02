import { type EditorState, type Extension, StateEffect } from "@codemirror/state";
import { type EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { findInText, type TextMatch } from "./find-in-text";
import { findTable, readRows } from "./find-table";
import { readRowCells } from "./table-row";

type Found = { readonly current: TextMatch | undefined; readonly words: string };

type FoundCell = {
  readonly column: number;
  readonly order: number;
  readonly row: number;
  readonly table: number;
};

/** 今いる所が表の中なら、そのセルまでスクロールする。 */
export const cellWanted = StateEffect.define<boolean>();

/**
 * 表は、元の文の代わりに React で描くので、ふつうの目印を付けられない。描いた文のほうに色を付ける。
 * 左右に並べたノートと同じ名前を使うので、自分が付けた分だけを消す。
 */
export function showFoundInTables(read: (state: EditorState) => Found): Extension {
  return ViewPlugin.define((view) => {
    let frame = 0;
    let isWanted = false;
    const clears: (() => void)[] = [];
    const clear = () => {
      for (const each of clears.splice(0)) each();
    };
    const show = () => {
      clear();
      const { current, words } = read(view.state);
      const all = [...view.contentDOM.querySelectorAll(".note-table table")].flatMap((table) =>
        findInElement(table, words),
      );
      const range = current && findCurrentRange(view, current, words);
      clears.push(
        addHighlights("note-found", all),
        addHighlights("note-found-current", range === undefined ? [] : [range]),
      );
      if (isWanted && range !== undefined) scrollToRange(range);
      // 表が遠くにあるときは、まだ描かれていない。描かれるまで待つ。
      isWanted &&=
        range === undefined && current !== undefined && isInTable(view.state, current.from);
    };
    return {
      destroy: () => {
        cancelAnimationFrame(frame);
        clear();
      },
      update: (update) => {
        if (hasEffect(update)) isWanted = true;
        if (read(update.startState).words === "" && read(update.state).words === "") return;
        cancelAnimationFrame(frame);
        // 表の中身は、この更新の後に描かれる。エディターも次の描画でスクロールするので、その後に動かす。
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(show);
        });
      },
    };
  });
}

function hasEffect({ transactions }: ViewUpdate): boolean {
  return transactions.some(({ effects }) => effects.some((effect) => effect.is(cellWanted)));
}

export function isInTable(state: EditorState, position: number): boolean {
  return findTable(state, position) !== undefined;
}

function scrollToRange(range: Range): void {
  range.startContainer.parentElement?.scrollIntoView({ block: "center", inline: "nearest" });
}

function addHighlights(name: string, ranges: readonly Range[]): () => void {
  const highlight = CSS.highlights.get(name) ?? new Highlight();
  for (const range of ranges) highlight.add(range);
  CSS.highlights.set(name, highlight);
  return () => {
    for (const range of ranges) highlight.delete(range);
  };
}

/** 今いる所を、描いた表の中で探す。記号だけに一致したときなど、セルの文になければ、セルの全部。 */
function findCurrentRange(view: EditorView, current: TextMatch, words: string): Range | undefined {
  const place = findCell(view.state, current, words);
  if (place === undefined) return undefined;
  const dom = [...view.contentDOM.querySelectorAll("[data-widget='table']")].find(
    (element) => findTable(view.state, view.posAtDOM(element))?.from === place.table,
  );
  const cell = dom?.querySelector("table")?.rows[place.row]?.cells[place.column];
  return cell && (findInElement(cell, words)[place.order] ?? toWholeRange(cell));
}

function toWholeRange(element: Element): Range {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range;
}

/** 元の文での位置から、表の何行目の何列目の、セルの中で何番目かを読む。 */
function findCell(state: EditorState, { from }: TextMatch, words: string): FoundCell | undefined {
  const table = findTable(state, from);
  const rows = table === undefined ? [] : readRows(state, table);
  const row = rows.findIndex((each) => each.from <= from && from <= each.to);
  const { from: start, text } = rows[row] ?? { from: 0, text: "" };
  const offset = from - start;
  const cells = readRowCells(text);
  const column = cells.findIndex((cell) => cell.start <= offset && offset <= cell.end);
  const before = text.slice(cells[column]?.start, offset);
  return table === undefined || row === -1 || column === -1
    ? undefined
    : { column, order: findInText(before, words).length, row, table: table.from };
}

/** 描いた文の中で、言葉のある所。太字などの境目をまたぐものは含まない。 */
function findInElement(element: Element, words: string): readonly Range[] {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const ranges: Range[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    for (const { from, to } of findInText(node.textContent ?? "", words)) {
      const range = document.createRange();
      range.setStart(node, from);
      range.setEnd(node, to);
      ranges.push(range);
    }
  }
  return ranges;
}
