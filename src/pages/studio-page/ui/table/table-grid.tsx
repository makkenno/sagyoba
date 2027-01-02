import { useRef } from "react";
import type { Table, TableEdit } from "../../../../entities/table";
import { useColumnDrag } from "../../../../shared/lib/pointer";
import type { ColumnActions } from "./column-actions";
import { TableFrame } from "./table-add-buttons";
import { TableBody, type TableBodyProps } from "./table-body";
import { TableHead } from "./table-head";
import type { CellPlace } from "./table-row-view";
import { toColumnLooks } from "./table-rows";
import { useGridCells } from "./use-grid-cells";

type TableGridProps = Pick<
  TableBodyProps,
  "checkboxes" | "editing" | "menu" | "openRowId" | "state"
> & {
  readonly columnActions: ColumnActions;
  readonly isTinted: (columnName: string) => boolean;
  readonly label: string;
  readonly onChangeEditing: (place?: CellPlace) => void;
  readonly onEdit: (edit: TableEdit) => void;
  readonly table: Table;
};

/** 表のセル。押すと書け、矢印キーで移れる。 */
export function TableGrid({
  checkboxes,
  columnActions,
  editing,
  isTinted,
  label,
  menu,
  onChangeEditing,
  onEdit,
  openRowId,
  state,
  table,
  table: { columns },
}: TableGridProps) {
  const gridRef = useRef<HTMLTableElement>(null);
  const { gridProps, headerActions, rangeCorners, rowActions, tabCell } = useGridCells({
    canAdd: menu.isOrdered && !state.isNarrowed && state.hiddenCount === 0,
    checkboxes,
    columns,
    editing,
    gridRef,
    onChangeEditing,
    onEdit,
    onEnterCell: menu.selection.clear,
    onRenameColumn: columnActions.onRename,
    rows: state.rows,
  });
  const columnDrag = useColumnDrag({
    onMove: (from, to) => {
      columnActions.onMove(columns[from].id, to);
    },
  });
  const { candidates, tints, values, widths } = toColumnLooks(table, checkboxes, isTinted);

  return (
    <TableFrame widths={widths} onAddColumn={columnActions.onAdd}>
      <table
        ref={gridRef}
        aria-label={label}
        aria-multiselectable
        aria-rowcount={table.rows.length + 1}
        className="table-grid"
        tabIndex={-1}
        {...gridProps}
        {...columnDrag.boardProps}
      >
        <TableHead
          checkboxes={checkboxes}
          columnActions={columnActions}
          columns={columns}
          drag={columnDrag}
          editing={editing}
          headerActions={headerActions}
          isTinted={isTinted}
          nameIndex={table.nameIndex}
          selection={menu.selection}
          state={state}
          values={values}
        />
        <TableBody
          candidates={candidates}
          checkboxes={checkboxes}
          columns={columns}
          editing={editing}
          menu={menu}
          openRowId={openRowId}
          rangeCorners={rangeCorners}
          rowActions={rowActions}
          state={state}
          tabCell={tabCell}
          tints={tints}
        />
      </table>
    </TableFrame>
  );
}
