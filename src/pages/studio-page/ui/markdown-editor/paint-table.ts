import type { EditorState } from "@codemirror/state";
import { Decoration } from "@codemirror/view";
import type { SyntaxNodeRef } from "@lezer/common";
import { readCellRange } from "./cell-range";
import { readEditedCell } from "./edited-cell";
import type { MarkdownPainter } from "./markdown-painter";
import { isAtFound } from "./note-find";
import { createTable } from "./note-widgets";
import { editedCellMark } from "./rendered-blocks";
import { isSourceOpen } from "./table-source-mode";

/** 表は、表のまま書く。書いているセルの中身は、書く欄の目印に置き換える。元の文を書いているときは false。 */
export function paintTable(painter: MarkdownPainter, { from, to }: SyntaxNodeRef): boolean {
  const { add, blocks, isEditing, state } = painter;
  const cell = readEditedCell(state, from, to);
  const isChosen = cell === undefined && isEditing(from, to);
  if (isChosen && isSourceOpen(state, from, to)) return false;
  const start = state.doc.lineAt(from).from;
  const end = state.doc.lineAt(to).to;
  const text =
    cell === undefined
      ? state.sliceDoc(start, end)
      : `${state.sliceDoc(start, cell.start)} ${editedCellMark} ${state.sliceDoc(cell.end, end)}`;
  const widget = createTable(blocks, text, {
    cell: cell && { column: cell.column, key: cell.key, row: cell.row, text: cell.text },
    ...readSelected(state, isChosen),
  });
  add(Decoration.replace({ block: true, widget }), start, end);
  return true;
}

/** 表で選んでいる所。セルをまとめて選んでいればその範囲、ほかの文と続けて選んでいれば表の全部。 */
function readSelected(state: EditorState, isChosen: boolean) {
  const range = isChosen ? readCellRange(state) : undefined;
  return {
    isSelected: isChosen && range === undefined && !state.selection.main.empty && !isAtFound(state),
    range: range && { anchor: range.anchor, head: range.head },
  };
}
