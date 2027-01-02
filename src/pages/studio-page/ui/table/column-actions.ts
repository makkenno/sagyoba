import {
  addTableColumn,
  duplicateTableColumn,
  moveTableColumn,
  readTable,
  removeTableColumn,
  type Table,
  type TableEdit,
} from "../../../../entities/table";
import { t } from "../../../../shared/lib/i18n";
import { toCellPlace } from "./next-cell";
import type { TableSort } from "./table-rows";
import type { CellPlace } from "./table-row-view";
import type { ColumnLook, useColumnLooks } from "./use-column-looks";
import type { TableState } from "./use-table-state";

export type ColumnActions = {
  /** 空の列を index 番目に足し、仮の名前を書き換えられるようにする。なければ最後に足す。 */
  readonly onAdd: (index?: number) => void;
  readonly onDuplicate: (columnId: string, index: number) => void;
  readonly onFilter: (columnId: string, values: ReadonlySet<string>) => void;
  readonly onLook: (look: ColumnLook, columnName: string, isOn: boolean) => void;
  readonly onMove: (columnId: string, toIndex: number) => void;
  readonly onRemove: (columnId: string) => void;
  /** 名前を変えるときに、選んだ見せ方を引き継ぐ。 */
  readonly onRename: (columnId: string, name: string) => void;
  readonly onSort: (sort: TableSort | undefined) => void;
};

type ColumnActionsInput = Pick<Table, "columns"> & {
  readonly edit: (edit: TableEdit) => void;
  readonly onWrite: (place: CellPlace | undefined) => void;
  readonly looks: ReturnType<typeof useColumnLooks>;
  readonly state: TableState;
};

/** 列の名前から開くメニューの操作。 */
export function toColumnActions({
  columns,
  edit,
  looks,
  onWrite,
  state,
}: ColumnActionsInput): ColumnActions {
  /** 列を足し、column 番目の名前を書き始める。 */
  const addAt = (change: TableEdit, column: number, isNew: boolean) => {
    edit((source) => {
      const next = change(source);
      const place = toCellPlace(next, { column, row: 0 });
      onWrite(place && { ...place, isNew });
      return next;
    });
  };
  return {
    onAdd: (index = columns.length) => {
      addAt(
        (source) =>
          addTableColumn(t("列 {0}", readTable(source).columns.length + 1), index)(source),
        index,
        true,
      );
    },
    onDuplicate: (columnId, index) => {
      addAt(duplicateTableColumn(columnId), index + 1, true);
    },
    onFilter: state.setFilter,
    onMove: (columnId, toIndex) => {
      edit(moveTableColumn(columnId, toIndex));
    },
    onRemove: (columnId) => {
      edit(removeTableColumn(columnId));
    },
    onRename: (columnId, name) => {
      // 見せ方は列の名前で残しているので、新しい名前に引き継ぐ。
      const column = columns.find(({ id }) => id === columnId);
      if (column !== undefined && name.trim() !== "" && name !== column.name)
        looks.keep(column.name, name);
    },
    onLook: looks.write,
    onSort: state.setSort,
  };
}
