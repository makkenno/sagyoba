import { useRef, type CSSProperties } from "react";
import type { Table, TableEdit } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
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
    >
      <thead className="table-head-group">
        <tr className="table-head">
          <th aria-label={t("行の番号")} className="table-corner" scope="col" />
          {columns.map((column, index) => (
            <TableColumnHeader
              key={column.id}
              actions={columnActions}
              column={column}
              filter={state.filters.get(column.id)}
              isCheckbox={checkboxes.has(column.id)}
              isRowName={index === 0}
              isTinted={isTinted(column.name)}
              sort={state.sort?.columnId === column.id ? state.sort : undefined}
              values={values[index]}
            />
          ))}
        </tr>
      </thead>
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

function toColumnStyle(
  widths: readonly string[],
): CSSProperties & { readonly "--table-columns": string } {
  return { "--table-columns": widths.join(" ") };
}
