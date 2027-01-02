import type { RefObject } from "react";
import {
  addTableRow,
  checkTableCell,
  readTable,
  renameTableColumn,
  type Table,
  type TableEdit,
  type TableRow,
} from "../../../../entities/table";
import type { NextCell } from "./cell-input";
import type { toCellLookup } from "./cell-lookup";
import { findNextCell, toCellPlace, type CellPosition } from "./next-cell";
import { headerRowId, type CellPlace } from "./table-row-view";
import type { useCellFocus } from "./use-cell-focus";

export type GridCellsInput = {
  /** 最後の行の下に、行を足せるか。隠れた行があるときは、足した行の場所が分からない。 */
  readonly canAdd: boolean;
  /** チェックボックスで出す列の ID。 */
  readonly checkboxes: ReadonlySet<string>;
  readonly columns: Table["columns"];
  readonly editing: CellPlace | undefined;
  readonly gridRef: RefObject<HTMLElement | null>;
  readonly onChangeEditing: (place?: CellPlace) => void;
  readonly onEdit: (edit: TableEdit) => void;
  /** セルに移ったとき。 */
  readonly onEnterCell: () => void;
  /** 列の名前を変えるとき。 */
  readonly onRenameColumn: (columnId: string, name: string) => void;
  /** 画面に出ている行。 */
  readonly rows: readonly TableRow[];
};

type CellWritingTools = {
  readonly focus: ReturnType<typeof useCellFocus>;
  readonly lookup: ReturnType<typeof toCellLookup>;
};

/** セルを書き終えて、留まるか、隣のセルを続けて書く操作。 */
export function toCellWriting(input: GridCellsInput, { focus, lookup }: CellWritingTools) {
  const { canAdd, checkboxes, columns, onChangeEditing, onEdit, onRenameColumn, rows } = input;
  /** 書くのをやめて、そのセルに留まる。 */
  const stay = (place: CellPlace) => {
    const cell = lookup.findCell(place);
    if (cell !== undefined) focus.move(cell);
    onChangeEditing();
  };
  /** 編集した後の表 text で、position のセルを書き始める。チェックボックスは、書かずに選ぶ。 */
  const enter = (text: string, position: CellPosition) => {
    // 1列目や列の名前を変えると ID も変わるので、変えた後の表で探す。
    const place = toCellPlace(text, position);
    const isBox = position.row > 0 && place !== undefined && checkboxes.has(place.columnId);
    if (isBox) focus.move(position);
    onChangeEditing(isBox ? undefined : place);
  };
  /** 最後のセルの次。何も書いていない行からは、空の行が増え続けないよう、足さずに書き終える。 */
  const addRow = (text: string, place: CellPlace): string => {
    const isEmpty = readTable(text).rows.at(-1)?.cells.join("") === "";
    if (isEmpty) {
      stay(place);
      return text;
    }
    const added = addTableRow()(text);
    enter(added, { column: 0, row: readTable(added).rows.length });
    return added;
  };
  /** edit でセルを決めて、その向きの隣のセルを書き始める。 */
  const finish = (place: CellPlace, edit: TableEdit, next: NextCell) => {
    const from = lookup.findCell(place);
    const target = from && findNextCell(from, next, { canAdd, columnCount: columns.length, rows });
    if (target === undefined) {
      stay(place);
      onEdit(edit);
      return;
    }
    onEdit((text) => {
      const edited = edit(text);
      if (target === "added") return addRow(edited, place);
      enter(edited, target);
      return edited;
    });
  };

  return {
    check: (place: CellPlace, isChecked: boolean) => {
      onEdit(checkTableCell(place.rowId, place.columnId, isChecked));
      stay(place);
    },
    finish,
    headerActions: {
      onCommit: (columnId: string, name: string, next: NextCell | undefined) => {
        const edit = renameTableColumn(columnId, name);
        onRenameColumn(columnId, name);
        if (next !== undefined) {
          finish({ columnId, rowId: headerRowId }, edit, next);
          return;
        }
        onEdit(edit);
        onChangeEditing();
      },
      onWrite: (columnId: string) => {
        onChangeEditing({ columnId, rowId: headerRowId });
      },
    },
    stay,
  };
}
