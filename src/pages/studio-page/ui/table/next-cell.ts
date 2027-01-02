import { readTable, type TableRow, type TableSource } from "../../../../entities/table";
import type { NextCell } from "./cell-input";
import { headerRowId, type CellPlace } from "./table-row-view";

/** 表の中の場所。row はファイルでの行の番号で、列の名前は 0。 */
export type CellPosition = { readonly column: number; readonly row: number };

type NextCellInput = {
  /** 最後の行の下に、行を足せるか。 */
  readonly canAdd: boolean;
  readonly columnCount: number;
  /** 画面に出ている行。 */
  readonly rows: readonly TableRow[];
};

const columnSteps = { down: 0, left: -1, next: 1, right: 1, stay: 0, up: 0 } as const;
const rowSteps = { down: 1, left: 0, next: 0, right: 0, stay: 0, up: -1 } as const;

/** その向きの隣のセル。行の端からは、隣の行へ続く。動かなければ undefined、行を足すなら "added"。 */
export function findNextCell(
  from: CellPosition,
  next: NextCell,
  { canAdd, columnCount, rows }: NextCellInput,
): CellPosition | "added" | undefined {
  if (next === "stay") return undefined;
  const numbers = [0, ...rows.map(({ number }) => number)];
  const index =
    (numbers.indexOf(from.row) + rowSteps[next]) * columnCount + from.column + columnSteps[next];
  if (index < 0) return undefined;
  const row = numbers.at(Math.floor(index / columnCount));
  if (row !== undefined) return { column: index % columnCount, row };
  return next === "next" && canAdd ? "added" : undefined;
}

/** source の表での、そのセルの場所。なくなっていれば undefined。 */
export function findPosition(
  source: TableSource,
  { columnId, rowId }: CellPlace,
): CellPosition | undefined {
  const { columns, rows } = readTable(source);
  const column = columns.findIndex(({ id }) => id === columnId);
  const row = rows.findIndex(({ id }) => id === rowId);
  return column === -1 || row === -1 ? undefined : { column, row: row + 1 };
}

/** source の表で、その場所にあるセル。 */
export function toCellPlace(
  source: TableSource,
  { column, row }: CellPosition,
): CellPlace | undefined {
  const { columns, rows } = readTable(source);
  const columnId = columns.at(column)?.id;
  const rowId = row === 0 ? headerRowId : rows.at(row - 1)?.id;
  return columnId === undefined || rowId === undefined ? undefined : { columnId, rowId };
}
