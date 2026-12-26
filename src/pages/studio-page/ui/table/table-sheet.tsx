import { Button } from "@mantine/core";
import type { Table, TableEdit } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import type { HtmlAnswers } from "../html-document/use-html-answers";
import { OpenedRow } from "./opened-row";
import { TableGrid } from "./table-grid";
import { TableToolbar } from "./table-toolbar";
import { useTableSheet } from "./use-table-sheet";

type TableSheetProps = {
  readonly answers: HtmlAnswers;
  readonly label: string;
  readonly onAddColumn: (name: string) => void;
  readonly onEdit: (edit: TableEdit) => void;
  readonly table: Table;
};

/** 上の帯、表、開いた行の詳細。 */
export function TableSheet({ answers, label, onAddColumn, onEdit, table }: TableSheetProps) {
  const { columns, rows } = table;
  const sheet = useTableSheet({ answers, onEdit, table });
  const { addRow, checkboxes, columnActions, duplicateRow, editing, insertRow } = sheet;
  const { isTinted, opened, setEditing, state } = sheet;

  return (
    <>
      <TableToolbar
        columns={columns}
        rowCount={rows.length}
        state={state}
        onAddColumn={onAddColumn}
        onAddRow={addRow}
      />
      <div className="table-body">
        <div className="table-scroll">
          <TableGrid
            checkboxes={checkboxes}
            columnActions={columnActions}
            editing={editing}
            isTinted={isTinted}
            label={label}
            openRowId={opened.row?.id}
            state={state}
            table={table}
            onAddRow={insertRow}
            onChangeEditing={setEditing}
            onDuplicateRow={duplicateRow}
            onEdit={onEdit}
            onOpenRow={opened.open}
          />
          {state.hiddenCount > 0 && (
            <Button className="table-more" variant="default" onClick={state.showMore}>
              {t("続きを表示（残り{0}件）", state.hiddenCount)}
            </Button>
          )}
        </div>
        <OpenedRow checkboxes={checkboxes} columns={columns} opened={opened} />
      </div>
    </>
  );
}
