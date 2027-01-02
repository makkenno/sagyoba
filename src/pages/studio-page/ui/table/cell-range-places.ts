import type { Table, TableRow, TableSource } from "../../../../entities/table";
import { isSamePlace, type PlaceRange, toCorners } from "../table-controls/place-range";
import type { TablePlace } from "../table-controls/table-layout";
import { findPosition, toCellPlace } from "./next-cell";
import type { CellPlace } from "./table-row-view";
import type { FocusMove } from "./use-cell-focus";

/** まとめて選んだセル。行と列が増えたり動いたりしても、同じセルを指すように、ID で持つ。 */
export type CellRange = { readonly anchor: CellPlace; readonly head: CellPlace };

/** 画面に出ている行と列。 */
type Shown = { readonly columns: Table["columns"]; readonly rows: readonly TableRow[] };

/** 画面に出ている順の、行と列の番号。隠れていれば undefined。 */
function toShown({ columns, rows }: Shown, place: CellPlace): TablePlace | undefined {
  const column = columns.findIndex(({ id }) => id === place.columnId);
  const row = rows.findIndex(({ id }) => id === place.rowId);
  return column === -1 || row === -1 ? undefined : { column, row };
}

/** 選んだセルの、画面に出ている順の端。1つだけなら、ふつうにフォーカスしたセルと同じなので undefined。 */
export function toShownCorners(shown: Shown, range: CellRange | undefined) {
  const anchor = range && toShown(shown, range.anchor);
  const head = range && toShown(shown, range.head);
  return anchor === undefined || head === undefined || isSamePlace(anchor, head)
    ? undefined
    : toCorners({ anchor, head });
}

/** place が選んだ所にあれば、その全部のセル。なければ、place だけ。 */
export function toBlock(
  { columns, rows }: Shown,
  corners: ReturnType<typeof toShownCorners>,
  { columnId, rowId }: CellPlace,
) {
  if (corners === undefined) return { columnIds: [columnId], isRange: false, rowIds: [rowId] };
  const { bottom, left, right, top } = corners;
  return {
    columnIds: columns.slice(left, right + 1).map(({ id }) => id),
    isRange: true,
    rowIds: rows.slice(top, bottom + 1).map(({ id }) => id),
  };
}

const steps: Readonly<Record<FocusMove, TablePlace>> = {
  down: { column: 0, row: 1 },
  left: { column: -1, row: 0 },
  right: { column: 1, row: 0 },
  up: { column: 0, row: -1 },
};

/** その向きの隣のセル。端なら、そのセルのまま。 */
export function toNeighbor(shown: Shown, place: CellPlace, move: FocusMove): CellPlace {
  const from = toShown(shown, place);
  if (from === undefined) return place;
  const { column, row } = steps[move];
  return {
    columnId: shown.columns[from.column + column]?.id ?? place.columnId,
    rowId: shown.rows[from.row + row]?.id ?? place.rowId,
  };
}

/** 行の番号で指した所を、source の表での ID にする。 */
export function toRange(source: TableSource, { anchor, head }: PlaceRange): CellRange | undefined {
  const [start, end] = [toCellPlace(source, anchor), toCellPlace(source, head)];
  return start && end && { anchor: start, head: end };
}

/** 書き換えで行の ID が変わっても、同じ場所を選んだままにする。 */
export function followRange(
  { anchor, head }: CellRange,
  before: TableSource,
  after: TableSource,
): CellRange | undefined {
  const [start, end] = [findPosition(before, anchor), findPosition(before, head)];
  return start && end && toRange(after, { anchor: start, head: end });
}
