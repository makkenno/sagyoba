import {
  Annotation,
  type EditorState,
  StateEffect,
  StateField,
  type Transaction,
} from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { findTable, readRows, type TableRow } from "./find-table";
import type { CellDraft } from "./rendered-blocks";
import {
  escapePipes,
  fillCell,
  readCellText,
  readRowCells,
  type RowCell,
  toCellSource,
  toMissingCells,
} from "./table-row";

type FoundCell = {
  readonly cell: RowCell;
  readonly column: number;
  readonly row: number;
  readonly rows: readonly TableRow[];
  readonly table: SyntaxNode;
};

/** 書いているセルの、中身の先頭の位置と、その行の文。 */
type EditedCell = { readonly position: number; readonly rowText: string };

/** 表の操作での書き換え。セルをまとめて選んでいるあいだも、止めない。 */
export const tableEdit = Annotation.define<boolean>();

/** 書くセルの中身の位置。書き終えたら、なし。 */
const cellChosen = StateEffect.define<{ readonly position?: number }>();

/** 表のまま書いているセル。前の行が増えても、同じセルを指し続ける。 */
export const editedCell = StateField.define<EditedCell | undefined>({
  create: () => {},
  update: (value, transaction) => {
    const chosen = transaction.effects.findLast((effect) => effect.is(cellChosen));
    if (chosen !== undefined) return toEditedCell(transaction.state, chosen.value.position);
    if (value === undefined || !transaction.docChanged) return value;
    // 元に戻すと、その文を書いていたときの選択も戻る。
    const isHistory = transaction.isUserEvent("undo") || transaction.isUserEvent("redo");
    return isHistory
      ? toEditedCell(transaction.state, transaction.state.selection.main.head)
      : followCell(value, transaction);
  },
});

function toEditedCell(state: EditorState, position?: number): EditedCell | undefined {
  const found = position === undefined ? undefined : findCell(state, position);
  const row = found?.rows[found.row];
  return found === undefined || row === undefined
    ? undefined
    : { position: row.from + found.cell.from, rowText: row.text };
}

/** ファイルの変更は違う所だけが届くので、位置だけでは、似た行を足されたときに隣の行へずれる。同じ文の行を探す。 */
function followCell(
  { position, rowText }: EditedCell,
  { changes, startState, state }: Transaction,
): EditedCell | undefined {
  const mapped = changes.mapPos(position, 1);
  const same = findCell(state, mapped)?.rows.filter(({ text }) => text === rowText) ?? [];
  const before = findCell(startState, position);
  const [row] = same;
  const isFound = row !== undefined && before !== undefined && same.length === 1;
  return toEditedCell(state, isFound ? row.from + before.cell.from : mapped);
}

export function findCell(state: EditorState, position: number): FoundCell | undefined {
  const table = findTable(state, position);
  if (table === undefined) return undefined;
  const rows = readRows(state, table);
  const row = rows.findIndex(({ from, to }) => from <= position && position <= to);
  const found = rows[row];
  if (found === undefined) return undefined;
  const cells = readRowCells(found.text);
  const offset = position - found.from;
  const column = cells.findIndex(({ end, start }) => start <= offset && offset <= end);
  const cell = cells[column];
  return cell === undefined ? undefined : { cell, column, row, rows, table };
}

function findEditedCell(state: EditorState) {
  const edited = state.field(editedCell);
  const found = edited && findCell(state, edited.position);
  const row = found?.rows[found.row];
  return found === undefined || row === undefined ? undefined : { ...found, from: row.from, row };
}

/** 書いているセルが from から to の中にあれば、その場所と、書く欄に出す文。 */
export function readEditedCell(
  state: EditorState,
  from: number,
  to: number,
): (CellDraft & { readonly end: number; readonly start: number }) | undefined {
  const position = state.field(editedCell)?.position;
  const isInside = position !== undefined && from <= position && position <= to;
  const found = isInside ? findEditedCell(state) : undefined;
  return found && toDraft(found);
}

function toDraft({
  cell,
  column,
  from,
  row,
  rows,
}: NonNullable<ReturnType<typeof findEditedCell>>) {
  return {
    end: from + cell.end,
    column,
    key: `${rows.indexOf(row)}-${column}`,
    row: rows.indexOf(row),
    start: from + cell.start,
    text: readCellText(row.text.slice(cell.from, cell.to)),
  };
}

export type CellPlace = {
  readonly column: number;
  /** 文を選ぶときの、終わり。なければ選ばない。 */
  readonly end?: number | undefined;
  /** カーソルを置く所。なければ文の終わり。 */
  readonly offset?: number | undefined;
  /** 見出しは 0。 */
  readonly row: number;
};

/** position にある表の、セルを書き始める。 */
export function editCell(view: EditorView, position: number, place: CellPlace): void {
  const { column, end, offset, row } = place;
  const { state } = view;
  const table = findTable(state, position);
  if (table === undefined) return;
  const rows = readRows(state, table);
  const [header] = rows;
  const target = rows[row];
  if (header === undefined || target === undefined) return;
  // あるセルに入るだけなら、ファイルを変えない。
  const isMissing = readRowCells(target.text)[column] === undefined;
  const insert = isMissing ? toMissingCells(target.text, readRowCells(header.text).length) : "";
  const cell = readRowCells(target.text + insert)[column];
  if (cell === undefined) return;
  const toPosition = (count: number) => target.from + Math.min(cell.to, cell.from + count);
  const anchor = toPosition(offset ?? cell.to);
  view.dispatch({
    annotations: tableEdit.of(true),
    changes: { from: target.to, insert },
    effects: cellChosen.of({ position: target.from + cell.from }),
    selection: { anchor, head: end === undefined ? anchor : toPosition(end) },
    userEvent: "input",
  });
}

export function writeCell(view: EditorView, text: string): void {
  const found = findEditedCell(view.state);
  if (found === undefined) return;
  const { cell, from, row } = found;
  const { insert, offset } = fillCell(row.text, cell, toCellSource(text));
  const position = from + cell.start + offset;
  view.dispatch({
    changes: { from: from + cell.start, insert, to: from + cell.end },
    effects: cellChosen.of({ position }),
    selection: { anchor: position },
    userEvent: "input.type",
  });
}

/** 書く欄で選んだ所を、ノートの選択にする。セルの中の文にも、コメントを付けられる。 */
export function selectInCell(view: EditorView, text: string, start: number, end: number): void {
  const found = findEditedCell(view.state);
  if (found === undefined) return;
  const from = found.from + found.cell.from;
  const to = found.from + found.cell.to;
  const toPosition = (offset: number) =>
    Math.min(to, from + escapePipes(text.slice(0, offset)).length);
  const selection = { anchor: toPosition(start), head: toPosition(end) };
  const { main } = view.state.selection;
  if (main.anchor !== selection.anchor || main.head !== selection.head) {
    view.dispatch({ selection });
  }
}

/** ノートで選んでいる所の、書いているセルの文の中での位置。 */
export function readRangeInCell({ state }: EditorView): {
  readonly end: number;
  readonly start: number;
} {
  const found = findEditedCell(state);
  if (found === undefined) return { end: 0, start: 0 };
  const from = found.from + found.cell.from;
  const toOffset = (position: number) => readCellText(state.sliceDoc(from, position)).length;
  const { main } = state.selection;
  return { end: toOffset(main.to), start: toOffset(main.from) };
}

/** 書いているセルの場所と、その表。 */
export function readEditedPlace(
  state: EditorState,
): Pick<FoundCell, "column" | "row" | "rows" | "table"> | undefined {
  return findEditedCell(state) && findCell(state, state.field(editedCell)?.position ?? 0);
}

export function finishCell(view: EditorView): void {
  if (view.state.field(editedCell) !== undefined) {
    view.dispatch({ effects: cellChosen.of({}) });
  }
}
