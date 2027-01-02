import type { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { type CellPlace, editCell } from "./edited-cell";
import { findTable, readRows } from "./find-table";
import type { DraggedCells } from "./pressed-cell";
import { escapePipes, readCellText, readRowCells } from "./table-row";

/** ドラッグで選んだ文を、ノートの選択に写す。1つのセルの中なら、そのセルを選んだまま書き始める。 */
export function selectCells(view: EditorView, position: number, dragged: DraggedCells): void {
  const { end, start, text } = dragged;
  const first = findSource(view.state, position, start);
  const last = findSource(view.state, position, end);
  if (first === undefined || last === undefined) return;
  if (first.from === last.from) {
    editCell(view, position, { ...start, ...findText(first.text, dragged, text) });
    return;
  }
  view.dispatch({
    selection: {
      anchor: first.from + toSourceOffset(first.text, start.offset ?? 0),
      head: last.from + toSourceOffset(last.text, end.offset ?? last.text.length),
    },
  });
  view.focus();
}

/** 太字などの記号があるセルでは、画面の位置が元の文とずれるので、同じ文を探す。なければセルの全部。 */
function findText(source: string, { end, start }: DraggedCells, text: string) {
  if (start.offset !== undefined && end.offset !== undefined) {
    return {
      end: toSourceOffset(source, end.offset),
      offset: toSourceOffset(source, start.offset),
    };
  }
  const found = source.indexOf(text);
  return found === -1
    ? { end: source.length, offset: 0 }
    : { end: found + text.length, offset: found };
}

/** 画面での文字の位置を、「|」を「\|」と書く元の文での位置にする。 */
function toSourceOffset(source: string, offset: number): number {
  return escapePipes(readCellText(source).slice(0, offset)).length;
}

function findSource(
  state: EditorState,
  position: number,
  { column, row }: CellPlace,
): { readonly from: number; readonly text: string } | undefined {
  const table = findTable(state, position);
  const { from, text } = (table && readRows(state, table)[row]) ?? { from: 0, text: "" };
  const cell = text === "" ? undefined : readRowCells(text)[column];
  return cell && { from: from + cell.from, text: text.slice(cell.from, cell.to) };
}
