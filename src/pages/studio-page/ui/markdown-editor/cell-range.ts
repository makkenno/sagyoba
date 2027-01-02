import { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { type CellPlace, editCell, findCell, finishCell, tableEdit } from "./edited-cell";
import { findTable, readRows, type TableRow } from "./find-table";
import type { PlaceRange } from "./rendered-blocks";
import { readRowCells } from "./table-row";
import { isSourceOpen } from "./table-source-mode";

export type CellRange = PlaceRange & {
  readonly rows: readonly TableRow[];
  readonly table: SyntaxNode;
};

/** まとめて選んでいるセル。ノートの選択の両端が、同じ表の別のセルにあるとき。 */
export function readCellRange(state: EditorState): CellRange | undefined {
  const { anchor, empty, head } = state.selection.main;
  const start = empty ? undefined : findCell(state, anchor);
  const end = start && findCell(state, head);
  if (start === undefined || end === undefined) return undefined;
  const { rows, table } = start;
  const isInTable = table.from === end.table.from && !isSourceOpen(state, table.from, table.to);
  if (!isInTable || isSamePlace(start, end)) return undefined;
  return {
    anchor: { column: start.column, row: start.row },
    head: { column: end.column, row: end.row },
    rows,
    table,
  };
}

export function isSamePlace(one: CellPlace, other: CellPlace): boolean {
  return one.row === other.row && one.column === other.column;
}

/**
 * position にある表の、anchor から head までのセルを選ぶ。1つだけなら、そのセルを書き始める。
 * ノートの選択にするので、コメントも付けられ、元に戻すと選んだ所も戻る。
 */
export function selectCellRange(
  view: EditorView,
  position: number,
  { anchor, head }: PlaceRange,
): void {
  const start = findSource(view.state, position, anchor);
  const end = findSource(view.state, position, head);
  if (start === undefined || end === undefined) return;
  if (start.from === end.from) {
    editCell(view, position, { ...start.place, end: start.to - start.from, offset: 0 });
    return;
  }
  finishCell(view);
  const isForward = start.from < end.from;
  view.dispatch({
    selection: isForward
      ? { anchor: start.from, head: end.to }
      : { anchor: start.to, head: end.from },
  });
  view.focus();
}

/** セルの中身の場所。見出しより短い行に足りないセルは、その行の最後のセルにする。 */
function findSource(
  state: EditorState,
  position: number,
  { column, row }: CellPlace,
): { readonly from: number; readonly place: CellPlace; readonly to: number } | undefined {
  const table = findTable(state, position);
  const found = table && readRows(state, table)[row];
  const cells = readRowCells(found?.text ?? "");
  const shown = Math.min(column, cells.length - 1);
  const { from, to } = cells[shown] ?? { from: 0, to: 0 };
  return found && { from: found.from + from, place: { column: shown, row }, to: found.from + to };
}

/**
 * セルをまとめて選んでいるあいだは、打った文字や太字などで、表の記号を書き換えない。
 * 選んだ所には、セルの区切りや改行も入っている。
 */
export const keepTable = EditorState.transactionFilter.of((transaction) => {
  const { changes, docChanged, startState } = transaction;
  const isTyped = transaction.isUserEvent("input") || transaction.isUserEvent("delete");
  if (!docChanged || !isTyped || transaction.annotation(tableEdit) === true) return transaction;
  const table = readCellRange(startState)?.table;
  const isInTable = table !== undefined && changes.touchesRange(table.from, table.to) !== false;
  return isInTable ? [] : transaction;
});
