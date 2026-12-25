import {
  removeTableColumn,
  renameTableColumn,
  type Table,
  type TableEdit,
} from "../../../../entities/flowchart";
import type { ColumnActions } from "./table-column-header";
import type { useColumnTints } from "./use-column-tints";
import type { TableState } from "./use-table-state";

type ColumnActionsInput = Pick<Table, "columns"> & {
  readonly edit: (edit: TableEdit) => void;
  readonly state: TableState;
  readonly tints: ReturnType<typeof useColumnTints>;
};

/** 列の名前から開くメニューの操作。 */
export function toColumnActions({
  columns,
  edit,
  state,
  tints,
}: ColumnActionsInput): ColumnActions {
  return {
    onFilter: state.setFilter,
    onRemove: (columnId) => {
      edit(removeTableColumn(columnId));
    },
    onRename: (columnId, name) => {
      edit(renameTableColumn(columnId, name));
      // 色は列の名前で残しているので、新しい名前に引き継ぐ。
      const column = columns.find(({ id }) => id === columnId);
      if (column !== undefined && tints.isTinted(column.name)) tints.setTinted(name, true);
    },
    onSort: state.setSort,
    onTint: tints.setTinted,
  };
}
