import { useState } from "react";
import { addTableRow, type Table, type TableEdit } from "../../../../entities/flowchart";
import type { HtmlAnswers } from "../html-document/use-html-answers";
import { toColumnActions } from "./column-actions";
import type { CellPlace } from "./table-row-view";
import { useColumnTints } from "./use-column-tints";
import { useOpenRow } from "./use-open-row";
import { useTableState } from "./use-table-state";

type TableSheetInput = {
  readonly answers: HtmlAnswers;
  readonly onEdit: (edit: TableEdit) => void;
  readonly table: Table;
};

/** 表の画面の状態と操作。 */
export function useTableSheet({ answers, onEdit, table }: TableSheetInput) {
  const { columns, rows } = table;
  const state = useTableState(table);
  const tints = useColumnTints(answers);
  const [editing, setEditing] = useState<CellPlace>();

  return {
    addRow: () => {
      state.showNewRow();
      onEdit(addTableRow());
      // 足した行は、1列目が空の行のうち最後のもの。届いたら、すぐ書けるようにする。
      const emptyCount = rows.filter(({ writtenName }) => writtenName === "").length;
      setEditing({ columnId: columns[0].id, rowId: `#${emptyCount}` });
    },
    columnActions: toColumnActions({ columns, edit: onEdit, state, tints }),
    editing,
    isTinted: tints.isTinted,
    opened: useOpenRow(table, onEdit),
    setEditing,
    state,
  };
}
