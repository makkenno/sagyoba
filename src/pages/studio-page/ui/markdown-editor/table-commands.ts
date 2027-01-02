import type { ChangeSpec, EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { type CellPlace, editCell, finishCell, readEditedPlace, tableEdit } from "./edited-cell";
import { findTable, readDelimiter, readRows, type TableRow } from "./find-table";
import {
  alignCell,
  type ColumnAlign,
  duplicateCell,
  insertCell,
  isEmptyRow,
  readAlign,
  removeCell,
  toEmptyRow,
} from "./table-lines";
import { readRowCells } from "./table-row";

export type TableLines = {
  readonly columnCount: number;
  readonly delimiter: TableRow;
  /** 見出しの行と、中身の行。 */
  readonly rows: readonly TableRow[];
  readonly table: SyntaxNode;
};

export function readTable(state: EditorState, position: number): TableLines | undefined {
  const table = findTable(state, position);
  if (table === undefined) return undefined;
  const rows = readRows(state, table);
  const delimiter = readDelimiter(state, table);
  const [header] = rows;
  if (header === undefined || delimiter === undefined) return undefined;
  return { columnCount: readRowCells(header.text).length, delimiter, rows, table };
}

/** 表を書き換え、place のセルを書き始める。place がなければ、書くのをやめる。1回で元に戻せる。 */
export function change(
  view: EditorView,
  { table }: TableLines,
  changes: ChangeSpec,
  place?: CellPlace,
): void {
  const { from } = table;
  finishCell(view);
  view.dispatch({ annotations: tableEdit.of(true), changes, userEvent: "input" });
  if (place !== undefined) editCell(view, from, place);
}

/** 行の前に置く、字下げや引用の印。見出しの行には項目の印が付くことがあるので、次の行で見る。 */
export function readPrefix({ doc }: EditorState, { from }: TableRow): string {
  return doc.sliceString(doc.lineAt(from).from, from);
}

/** row 番目の行の下に、text の行を足す。 */
function insertRow(view: EditorView, lines: TableLines, place: CellPlace, text: string): void {
  const { delimiter, rows } = lines;
  const above = place.row === 1 ? delimiter : rows[place.row - 1];
  if (above === undefined) return;
  const from = view.state.doc.lineAt(above.to).to;
  const insert = `\n${readPrefix(view.state, delimiter)}${text}`;
  change(view, lines, { from, insert }, place);
}

/** place の行に空の行を足し、そのセルを書き始める。下の行はずれる。 */
export function addRow(view: EditorView, position: number, place?: CellPlace): void {
  const lines = readTable(view.state, position);
  if (lines === undefined) return;
  const target = place ?? { column: 0, row: lines.rows.length };
  insertRow(view, lines, target, toEmptyRow(lines.columnCount));
}

export function duplicateRow(view: EditorView, position: number, row: number): void {
  const lines = readTable(view.state, position);
  const source = lines?.rows[row];
  if (lines === undefined || source === undefined || row === 0) return;
  insertRow(view, lines, { column: 0, row: row + 1 }, source.text);
}

export function removeRow(view: EditorView, position: number, row: number): void {
  const lines = readTable(view.state, position);
  const removed = lines?.rows[row];
  if (lines === undefined || removed === undefined || row === 0) return;
  const line = view.state.doc.lineAt(removed.from);
  const next = Math.min(row, lines.rows.length - 2);
  change(view, lines, { from: line.from - 1, to: line.to }, { column: 0, row: next });
}

type LineEdits = (row: string, isDelimiter: boolean) => ReturnType<typeof insertCell>;

export function changeColumns(
  view: EditorView,
  lines: TableLines,
  edit: LineEdits,
  place: CellPlace | undefined,
): void {
  const { delimiter, rows } = lines;
  const changes = [delimiter, ...rows].flatMap((row) => {
    const edited = edit(row.text, row === delimiter);
    return edited === undefined
      ? []
      : [{ from: row.from + edited.from, insert: edited.insert, to: row.from + edited.to }];
  });
  change(view, lines, changes, place);
}

/** column 番目に空の列を足し、見出しを書き始める。右の列はずれる。 */
export function addColumn(view: EditorView, position: number, column?: number): void {
  const lines = readTable(view.state, position);
  if (lines === undefined) return;
  const index = column ?? lines.columnCount;
  changeColumns(
    view,
    lines,
    (row, isDelimiter) => insertCell(row, index, isDelimiter ? "---" : ""),
    { column: index, row: 0 },
  );
}

export function duplicateColumn(view: EditorView, position: number, column: number): void {
  const lines = readTable(view.state, position);
  if (lines === undefined) return;
  changeColumns(view, lines, (row) => duplicateCell(row, column), { column: column + 1, row: 0 });
}

export function removeColumn(view: EditorView, position: number, column: number): void {
  const lines = readTable(view.state, position);
  if (lines === undefined || lines.columnCount < 2) return;
  const next = Math.min(column, lines.columnCount - 2);
  changeColumns(view, lines, (row) => removeCell(row, column), { column: next, row: 0 });
}

export function alignColumn(
  view: EditorView,
  position: number,
  column: number,
  align: ColumnAlign,
): void {
  const lines = readTable(view.state, position);
  if (lines === undefined) return;
  changeColumns(
    view,
    lines,
    (row, isDelimiter) => (isDelimiter ? alignCell(row, column, align) : undefined),
    { column, row: 0 },
  );
}

/** メニューに出すための、行の数。見出しの行も数える。 */
export function readRowCount(view: EditorView, position: number): number {
  return readTable(view.state, position)?.rows.length ?? 0;
}

/** メニューに出すための、列の数と寄せ方。 */
export function readColumn(view: EditorView, position: number, column: number) {
  const lines = readTable(view.state, position);
  return {
    align: lines && readAlign(lines.delimiter.text, column),
    columnCount: lines?.columnCount ?? 0,
  };
}

/** next は Tab で進むときで、最後のセルから行を足す。right は矢印キーで、足さない。 */
export type CellMove = "above" | "below" | "next" | "previous" | "right";

/** 隣のセルへ移る。最後のセルから次へ進むと、行を足す。上下の端からは、表の外へ出る。 */
export function moveCell(view: EditorView, move: CellMove): void {
  const found = readEditedPlace(view.state);
  if (found === undefined) return;
  const { column, row, rows, table } = found;
  const columns = readTable(view.state, table.from)?.columnCount ?? 1;
  const step = { above: -columns, below: columns, next: 1, previous: -1, right: 1 }[move];
  const index = row * columns + column + step;
  if (index >= rows.length * columns) passLastCell(view, found, move);
  else if (index >= 0) {
    editCell(view, table.from, { column: index % columns, row: Math.floor(index / columns) });
  } else if (move === "above") leaveTableAbove(view);
}

function passLastCell(
  view: EditorView,
  { row, rows, table }: NonNullable<ReturnType<typeof readEditedPlace>>,
  move: CellMove,
): void {
  // 空の行が増え続けないよう、何も書いていない行からは外へ出る。
  const isDone = row > 0 && isEmptyRow(rows[row]?.text ?? "");
  if (move === "next" && !isDone) addRow(view, table.from);
  else leaveTable(view);
}

/** 書き終えて、表の次の行に移る。次の行がなければ、書くのをやめる。 */
export function leaveTable(view: EditorView): void {
  const { doc } = view.state;
  const table = readEditedPlace(view.state)?.table;
  const end = table === undefined ? doc.length : doc.lineAt(table.to).to;
  finishCell(view);
  if (end < doc.length) moveCaret(view, end + 1);
}

function leaveTableAbove(view: EditorView): void {
  const table = readEditedPlace(view.state)?.table;
  const start = table === undefined ? 0 : view.state.doc.lineAt(table.from).from;
  if (start === 0) return;
  finishCell(view);
  moveCaret(view, start - 1);
}

function moveCaret(view: EditorView, anchor: number): void {
  view.dispatch({ scrollIntoView: true, selection: { anchor } });
  view.focus();
}
