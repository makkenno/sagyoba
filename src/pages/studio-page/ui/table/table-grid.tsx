import { useRef, type CSSProperties } from "react";
import type { Table, TableEdit } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import { useColumnDrag, type ColumnDrag } from "../common/use-column-drag";
import { TableColumnHeader, type ColumnActions } from "./table-column-header";
import { TableRowView, type CellPlace } from "./table-row-view";
import { readColumnValues, toCandidates, toColumnWidth, toTints } from "./table-rows";
import { useGridCells } from "./use-grid-cells";
import type { TableState } from "./use-table-state";

type TableGridProps = {
  /** チェックボックスで出す列の ID。 */
  readonly checkboxes: ReadonlySet<string>;
  readonly columnActions: ColumnActions;
  /** 書いているセル。 */
  readonly editing: CellPlace | undefined;
  readonly isTinted: (columnName: string) => boolean;
  readonly label: string;
  readonly onChangeEditing: (place?: CellPlace) => void;
  readonly onEdit: (edit: TableEdit) => void;
  readonly onOpenRow: (rowId: string) => void;
  readonly openRowId: string | undefined;
  readonly state: TableState;
  readonly table: Table;
};

/** 表のセル。押すと書け、矢印キーで移れる。 */
export function TableGrid({
  checkboxes,
  columnActions,
  editing,
  isTinted,
  label,
  onChangeEditing,
  onEdit,
  onOpenRow,
  openRowId,
  state,
  table,
}: TableGridProps) {
  const gridRef = useRef<HTMLTableElement>(null);
  const { columns } = table;
  const { gridProps, rowActions, tabCell } = useGridCells({
    checkboxes,
    columns,
    editing,
    gridRef,
    onChangeEditing,
    onEdit,
    onOpenRow,
    rows: state.rows,
  });
  const columnDrag = useColumnDrag({
    // 1列目は行の名前で、コメントがその値で行を指すので、動かさない。
    fixedCount: 1,
    onMove: (from, to) => {
      columnActions.onMove(columns[from].id, to);
    },
  });
  const widths = columns.map((_, index) => `${toColumnWidth(table, index)}px`);
  const values = columns.map(({ id }, index) =>
    readColumnValues(table.rows, index, checkboxes.has(id)),
  );
  const candidates = columns.map((_, index) => toCandidates(table.rows, index));
  const tints = columns.map(({ name }, index) =>
    isTinted(name) ? toTints(values[index]) : undefined,
  );

  return (
    <table
      ref={gridRef}
      aria-label={label}
      aria-rowcount={table.rows.length + 1}
      className="table-grid"
      style={toColumnStyle(widths)}
      tabIndex={-1}
      {...gridProps}
      {...columnDrag.boardProps}
    >
      <TableHead
        checkboxes={checkboxes}
        columnActions={columnActions}
        columns={columns}
        drag={columnDrag}
        isTinted={isTinted}
        state={state}
        values={values}
      />
      <tbody className="table-rows">
        {state.rows.map((row) => (
          <TableRowView
            key={row.id}
            actions={rowActions}
            candidates={candidates}
            checkboxes={checkboxes}
            columns={columns}
            editingColumnId={editing?.rowId === row.id ? editing.columnId : undefined}
            isOpen={openRowId === row.id}
            row={row}
            tabColumn={tabCell.row === row.number ? tabCell.column : undefined}
            tints={tints}
          />
        ))}
      </tbody>
    </table>
  );
}

/** 列の名前の行。 */
function TableHead({
  checkboxes,
  columnActions,
  columns,
  drag,
  isTinted,
  state,
  values,
}: Pick<TableGridProps, "checkboxes" | "columnActions" | "isTinted" | "state"> & {
  readonly columns: Table["columns"];
  readonly drag: ColumnDrag;
  /** 列ごとの、使っている値。 */
  readonly values: readonly (readonly string[])[];
}) {
  return (
    <thead className="table-head-group">
      <tr className="table-head">
        <th aria-label={t("行の番号")} className="table-corner" scope="col" />
        {columns.map((column, index) => (
          <TableColumnHeader
            key={column.id}
            actions={columnActions}
            column={column}
            columnCount={columns.length}
            drag={drag}
            filter={state.filters.get(column.id)}
            index={index}
            isCheckbox={checkboxes.has(column.id)}
            isTinted={isTinted(column.name)}
            sort={state.sort?.columnId === column.id ? state.sort : undefined}
            values={values[index]}
          />
        ))}
      </tr>
    </thead>
  );
}

function toColumnStyle(
  widths: readonly string[],
): CSSProperties & { readonly "--table-columns": string } {
  return { "--table-columns": widths.join(" ") };
}
