import type { Table } from "../../../../entities/table";
import type { Corners } from "../table-controls/place-range";
import type { RowMenuActions } from "./table-row-menu";
import { TableRowView, type CellPlace } from "./table-row-view";
import type { useGridCells } from "./use-grid-cells";
import { useRowDrag } from "./use-row-drag";
import type { TableState } from "./use-table-state";

export type TableBodyProps = Pick<
  ReturnType<typeof useGridCells>,
  "rangeCorners" | "rowActions" | "tabCell"
> & {
  /** 列ごとの、入力の候補。 */
  readonly candidates: readonly (readonly string[])[];
  /** チェックボックスで出す列の ID。 */
  readonly checkboxes: ReadonlySet<string>;
  readonly columns: Table["columns"];
  /** 書いているセル。 */
  readonly editing: CellPlace | undefined;
  /** 選んだ行への操作。 */
  readonly menu: RowMenuActions;
  readonly openRowId: string | undefined;
  readonly state: TableState;
  /** 列ごとの、値の色。 */
  readonly tints: readonly (ReadonlyMap<string, number> | undefined)[];
};

/** 1件ずつの行。列で並べていないあいだは、左の「⋮⋮」で並べ替えられる。 */
export function TableBody({
  candidates,
  checkboxes,
  columns,
  editing,
  menu,
  openRowId,
  rangeCorners,
  rowActions,
  state: { rows },
  tabCell,
  tints,
}: TableBodyProps) {
  const { ids, move } = menu.selection;
  const drag = useRowDrag({ isEnabled: menu.isOrdered, onMove: move, selectedIds: ids });
  return (
    <tbody className="table-rows" {...drag.bodyProps}>
      {rows.map((row, index) => (
        <TableRowView
          key={row.id}
          actions={rowActions}
          candidates={candidates}
          checkboxes={checkboxes}
          columns={columns}
          drag={drag}
          editingColumnId={editing?.rowId === row.id ? editing.columnId : undefined}
          isOpen={openRowId === row.id}
          menu={menu}
          range={rangeCorners && isBetween(rangeCorners, index) ? rangeCorners : undefined}
          row={row}
          tabColumn={tabCell.row === row.number ? tabCell.column : undefined}
          tints={tints}
        />
      ))}
    </tbody>
  );
}

function isBetween({ bottom, top }: Corners, index: number): boolean {
  return top <= index && index <= bottom;
}
