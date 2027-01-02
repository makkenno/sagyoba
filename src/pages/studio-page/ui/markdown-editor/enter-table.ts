import { type Extension, Prec, type SelectionRange } from "@codemirror/state";
import { type Command, type EditorView, keymap, ViewPlugin } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { type CellPlace, editCell, editedCell } from "./edited-cell";
import { findTable, readRows, type TableRow } from "./find-table";
import { readRowCells } from "./table-row";
import { isSourceOpen } from "./table-source-mode";

/** position のそばの、表のまま出している表。 */
function findShownTable(view: EditorView, position: number) {
  const table = findTable(view.state, position);
  return table !== undefined && !isSourceOpen(view.state, table.from, table.to) ? table : undefined;
}

type Side = "end" | "start";

/** 隣の行にある、表のまま出している表。 */
function findNextTable(view: EditorView, isForward: boolean): SyntaxNode | undefined {
  const { doc, selection } = view.state;
  const line = doc.lineAt(selection.main.head);
  const number = line.number + (isForward ? 1 : -1);
  const isOutside = number < 1 || number > doc.lines;
  const table = isOutside ? undefined : findShownTable(view, doc.line(number).to);
  const isInside = table !== undefined && table.from <= line.to && table.to >= line.from;
  return isInside ? undefined : table;
}

/** 隣の行が表なら、端のセルを書き始める。 */
function enterNextTable(view: EditorView, isForward: boolean, side: Side): boolean {
  const table = findNextTable(view, isForward);
  if (table === undefined) return false;
  const rows = readRows(view.state, table);
  const row = isForward ? 0 : rows.length - 1;
  const column = side === "start" ? 0 : readRowCells(rows[row]?.text ?? "").length - 1;
  editCell(view, table.from, { column, offset: side === "start" ? 0 : undefined, row });
  return true;
}

/** 折り返した行の中で上下に動くだけなら、表には入らない。 */
function isAtRowEdge(view: EditorView, isForward: boolean): boolean {
  const { head } = view.state.selection.main;
  const line = view.state.doc.lineAt(head);
  const caret = view.coordsAtPos(head);
  const edge = view.coordsAtPos(isForward ? line.to : line.from);
  if (caret === null || edge === null) return false;
  return Math.abs(caret.top - edge.top) < (caret.bottom - caret.top) / 2;
}

const moveByRow =
  (isForward: boolean): Command =>
  (view) =>
    view.state.selection.main.empty &&
    isAtRowEdge(view, isForward) &&
    enterNextTable(view, isForward, "start");

const moveByCharacter =
  (isForward: boolean): Command =>
  (view) => {
    const { empty, head } = view.state.selection.main;
    const line = view.state.doc.lineAt(head);
    return (
      empty &&
      head === (isForward ? line.to : line.from) &&
      enterNextTable(view, isForward, isForward ? "start" : "end")
    );
  };

/** 表の行とつながると表が崩れるので、消す代わりに表へ移る。空の行は、ふつうに消す。 */
const removeByCharacter =
  (isForward: boolean): Command =>
  (view) => {
    const line = view.state.doc.lineAt(view.state.selection.main.head);
    return line.text !== "" && moveByCharacter(isForward)(view);
  };

/** position のある行とセル。文の外なら、すぐ前のもの。 */
function findPlace(rows: readonly TableRow[], position: number) {
  const row = Math.max(
    0,
    rows.findLastIndex(({ from }) => from <= position),
  );
  const { from, text } = rows[row] ?? { from: 0, text: "" };
  const cells = readRowCells(text);
  const column = Math.max(
    0,
    cells.findLastIndex(({ start }) => start <= position - from),
  );
  const cell = cells[column] ?? { from: 0, to: 0 };
  return { column, end: from + cell.to, row, start: from + cell.from };
}

/** 表の行 rows の中で選んでいる所。いくつかのセルを選んでいれば undefined。 */
function toSelectedPlace(
  rows: readonly TableRow[],
  { empty, from, to }: SelectionRange,
): CellPlace | undefined {
  const { column, end, row, start } = findPlace(rows, from);
  if (empty) return { column, offset: Math.max(0, from - start), row };
  return from < start || to > end
    ? undefined
    : { column, end: to - start, offset: from - start, row };
}

/**
 * ノートの選択が表の中だけにあるのに、どのセルも書いていなければ、そのセルを書き始める。
 * 表の中では、ノートのカーソルは見えない。
 */
function enterSelectedCell(view: EditorView): void {
  const { main } = view.state.selection;
  if (!view.hasFocus || view.state.field(editedCell) !== undefined) return;
  const table = findShownTable(view, main.from);
  if (table === undefined || main.to > table.to) return;
  const place = toSelectedPlace(readRows(view.state, table), main);
  if (place !== undefined) editCell(view, table.from, place);
}

const enterWhenSelected = ViewPlugin.define((view) => {
  let isPressing = false;
  let timer: number | undefined;
  const enterLater = () => {
    window.clearTimeout(timer);
    // 押したセルは、click で書き始める。その後で確かめる。
    timer = window.setTimeout(() => {
      if (!isPressing) enterSelectedCell(view);
    });
  };
  const press = () => {
    isPressing = true;
  };
  const release = () => {
    if (!isPressing) return;
    isPressing = false;
    enterLater();
  };
  view.dom.addEventListener("mousedown", press);
  window.addEventListener("mouseup", release);
  window.addEventListener("dragend", release);
  return {
    destroy: () => {
      window.clearTimeout(timer);
      view.dom.removeEventListener("mousedown", press);
      window.removeEventListener("mouseup", release);
      window.removeEventListener("dragend", release);
    },
    update: ({ docChanged, focusChanged, selectionSet, state }) => {
      const isMoved = docChanged || focusChanged || selectionSet;
      if (isMoved && state.field(editedCell) === undefined) enterLater();
    },
  };
});

/** 矢印キーなどで表に入ると、表のまま、端のセルを書き始める。 */
export const enterTable: Extension = [
  enterWhenSelected,
  Prec.high(
    keymap.of([
      { key: "ArrowDown", run: moveByRow(true) },
      { key: "ArrowLeft", run: moveByCharacter(false) },
      { key: "ArrowRight", run: moveByCharacter(true) },
      { key: "ArrowUp", run: moveByRow(false) },
      { key: "Backspace", run: removeByCharacter(false) },
      { key: "Delete", run: removeByCharacter(true) },
    ]),
  ),
];
