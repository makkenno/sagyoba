import type { EditorView } from "@codemirror/view";
import { type CellPlace, readEditedPlace } from "./edited-cell";
import { change, changeColumns, readPrefix, readTable } from "./table-commands";
import { moveCell, toEmptyRow, widenDelimiter, writeCells } from "./table-lines";

/** 行や列を動かす、元の番号と、動かした後の番号。 */
export type TableMove = { readonly from: number; readonly to: number };

/** 行を動かす。見出しの行は動かさず、その上にも入れない。place があれば、そのセルを書き始める。 */
export function moveRow(
  view: EditorView,
  position: number,
  { from, to }: TableMove,
  place?: CellPlace,
): void {
  const lines = readTable(view.state, position);
  if (lines === undefined || from === to) return;
  const { rows } = lines;
  if (Math.min(from, to) < 1 || Math.max(from, to) >= rows.length) return;
  const moved = rows.toSpliced(from, 1).toSpliced(to, 0, ...rows.slice(from, from + 1));
  // 字下げや引用の印は、その場所に残し、行の文だけを入れ替える。
  const changes = rows.flatMap((row, index) => {
    const insert = moved[index]?.text ?? "";
    return insert === row.text ? [] : [{ from: row.from, insert, to: row.to }];
  });
  change(view, lines, changes, place);
}

/** 列を、寄せ方と中のセルごと動かす。place があれば、そのセルを書き始める。 */
export function moveColumn(
  view: EditorView,
  position: number,
  { from, to }: TableMove,
  place?: CellPlace,
): void {
  const lines = readTable(view.state, position);
  if (lines === undefined || from === to) return;
  if (Math.min(from, to) < 0 || Math.max(from, to) >= lines.columnCount) return;
  changeColumns(view, lines, (row) => moveCell(row, from, to), place);
}

/** 写したセルを、書いているセルから右下へ入れる。足りない行と列は足す。 */
export function pasteCells(view: EditorView, cells: readonly (readonly string[])[]): void {
  const place = readEditedPlace(view.state);
  const lines = place && readTable(view.state, place.table.from);
  if (place === undefined || lines === undefined) return;
  const { column, row: top } = place;
  const { columnCount, delimiter, rows } = lines;
  const width = Math.max(columnCount, ...cells.map((values) => column + values.length));
  const written = [delimiter, ...rows].flatMap((row, index) => {
    const values = cells[index - 1 - top] ?? [];
    // 見出しの列の数が、表の列の数になる。
    const wide = index === 1 ? writeCells(row.text, width, []) : row.text;
    const insert = index === 0 ? widenDelimiter(wide, width) : writeCells(wide, column, values);
    const isSame = insert === row.text || (index > 1 && values.length === 0);
    return isSame ? [] : [{ from: row.from, insert, to: row.to }];
  });
  const prefix = readPrefix(view.state, delimiter);
  const added = cells
    .slice(rows.length - top)
    .map((values) => `\n${prefix}${writeCells(toEmptyRow(width), column, values)}`);
  const last = rows.length > 1 ? rows.at(-1) : delimiter;
  const end = view.state.doc.lineAt(last?.to ?? delimiter.to).to;
  change(view, lines, [...written, { from: end, insert: added.join("") }], {
    column,
    row: top,
  });
}
