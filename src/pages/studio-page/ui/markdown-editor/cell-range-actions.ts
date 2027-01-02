import { type Extension, Prec } from "@codemirror/state";
import { EditorView, type KeyBinding, keymap } from "@codemirror/view";
import { readCopiedTable } from "../table/copied-table";
import { type CellRange, keepTable, readCellRange, selectCellRange } from "./cell-range";
import { toCopiedHtml, toCopiedText } from "../table/copied-cells";
import { toCorners } from "../table-controls/place-range";
import { editCell } from "./edited-cell";
import { change, leaveTable, readTable } from "./table-commands";
import { clearCells, readCellTexts } from "./table-lines";
import { pasteCells } from "./table-moves";

/** 選んだセルを空にする。行と列は残す。 */
function clearRange(view: EditorView, { anchor, head, rows, table }: CellRange): void {
  const lines = readTable(view.state, table.from);
  if (lines === undefined) return;
  const { left, right } = toCorners({ anchor, head });
  const changes = readRangeRows(rows, { anchor, head }).flatMap(({ from, text }) =>
    clearCells(text, left, right).map((edit) => ({
      from: from + edit.from,
      insert: edit.insert,
      to: from + edit.to,
    })),
  );
  if (changes.length === 0) return;
  change(view, lines, changes);
  selectCellRange(view, table.from, { anchor, head });
}

function readRangeRows(rows: CellRange["rows"], range: Pick<CellRange, "anchor" | "head">) {
  const { bottom, top } = toCorners(range);
  return rows.slice(top, bottom + 1);
}

/** 表計算ソフトにも、ノートにも、表として貼り付けられる形で写す。 */
function copyRange(data: DataTransfer, { anchor, head, rows }: CellRange): void {
  const { left, right } = toCorners({ anchor, head });
  const cells = readRangeRows(rows, { anchor, head }).map(({ text }) =>
    readCellTexts(text, left, right),
  );
  data.setData("text/plain", toCopiedText(cells));
  data.setData("text/html", toCopiedHtml(cells));
}

/** 選んだ所の左上から貼り付ける。表でない文は、左上のセルに入れる。 */
function pasteInRange(view: EditorView, data: DataTransfer, range: CellRange): void {
  const text = data.getData("text/plain");
  if (text === "") return;
  const { left, top } = toCorners(range);
  editCell(view, range.table.from, { column: left, row: top });
  pasteCells(view, readCopiedTable(data) ?? [[text]]);
}

const rangeEvents = EditorView.domEventHandlers({
  copy: (event, view) =>
    withClipboard(event, view, (data, range) => {
      copyRange(data, range);
    }),
  cut: (event, view) =>
    withClipboard(event, view, (data, range) => {
      copyRange(data, range);
      clearRange(view, range);
    }),
  paste: (event, view) =>
    withClipboard(event, view, (data, range) => {
      pasteInRange(view, data, range);
    }),
});

function withClipboard(
  event: ClipboardEvent,
  { state }: EditorView,
  run: (data: DataTransfer, range: CellRange) => void,
): boolean {
  const range = readCellRange(state);
  if (range === undefined || event.clipboardData === null) return false;
  event.preventDefault();
  run(event.clipboardData, range);
  return true;
}

type RangeCommand = (view: EditorView, range: CellRange) => void;

const whenSelected = (command: RangeCommand) => (view: EditorView) => {
  const range = readCellRange(view.state);
  if (range !== undefined) command(view, range);
  return range !== undefined;
};

/** 選び始めたセルを書く。 */
const writeStart: RangeCommand = (view, { anchor, table }) => {
  editCell(view, table.from, anchor);
};

/** 選ぶ範囲を、1行か1列、広げるか縮める。 */
const stretch =
  (rowStep: number, columnStep: number): RangeCommand =>
  (view, { anchor, head, rows, table }) => {
    const columnCount = readTable(view.state, table.from)?.columnCount ?? 1;
    const column = clampTo(head.column + columnStep, columnCount - 1);
    const row = clampTo(head.row + rowStep, rows.length - 1);
    selectCellRange(view, table.from, { anchor, head: { column, row } });
  };

function clampTo(value: number, max: number): number {
  return Math.min(Math.max(value, 0), max);
}

const toArrow = (key: string, rowStep: number, columnStep: number): KeyBinding => ({
  key,
  run: whenSelected(writeStart),
  shift: whenSelected(stretch(rowStep, columnStep)),
});

const rangeKeys: readonly KeyBinding[] = [
  { key: "Backspace", run: whenSelected(clearRange) },
  { key: "Delete", run: whenSelected(clearRange) },
  { key: "Enter", run: whenSelected(writeStart) },
  { key: "Tab", run: whenSelected(writeStart) },
  {
    key: "Escape",
    run: whenSelected((view, range) => {
      writeStart(view, range);
      leaveTable(view);
    }),
  },
  toArrow("ArrowDown", 1, 0),
  toArrow("ArrowLeft", 0, -1),
  toArrow("ArrowRight", 0, 1),
  toArrow("ArrowUp", -1, 0),
];

/** まとめて選んだセルを、コピー、切り取り、貼り付け、削除する。 */
export const cellRange: Extension = [keepTable, Prec.highest([rangeEvents, keymap.of(rangeKeys)])];
