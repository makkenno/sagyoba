import { Button } from "@mantine/core";
import type { Table, TableEdit } from "../../../../entities/table";
import { t } from "../../../../shared/lib/i18n";
import type { HtmlAnswers } from "../html-document/use-html-answers";
import { OpenedRow } from "./opened-row";
import { SelectedRowsBar } from "./selected-rows-bar";
import { AddRowBar } from "./table-add-buttons";
import { TableGrid } from "./table-grid";
import { TableToolbar } from "./table-toolbar";
import { useRequestedRow } from "./use-requested-row";
import { useTableSheet } from "./use-table-sheet";

type TableSheetProps = {
  readonly answers: HtmlAnswers;
  /** 列のないファイルに、最初の列を足したばかりか。 */
  readonly isStarted: boolean;
  readonly label: string;
  readonly onEdit: (edit: TableEdit) => void;
  readonly table: Table;
};

/** 上の帯、表、開いた行の詳細。 */
export function TableSheet({ answers, isStarted, label, onEdit, table }: TableSheetProps) {
  const { columns, rows } = table;
  const sheet = useTableSheet({ answers, isStarted, onEdit, table });
  const { addRow, checkboxes, columnActions, editing, isTinted, menu } = sheet;
  const { opened, setEditing, state } = sheet;
  const scrollRef = useRequestedRow(sheet);

  return (
    <>
      <TableToolbar columns={columns} rowCount={rows.length} state={state} />
      <div className="table-body">
        <div ref={scrollRef} className="table-scroll" data-selecting={menu.selection.ids.size > 0}>
          <div className="table-extent">
            <TableGrid
              checkboxes={checkboxes}
              columnActions={columnActions}
              editing={editing}
              isTinted={isTinted}
              label={label}
              menu={menu}
              openRowId={opened.row?.id}
              state={state}
              table={table}
              onChangeEditing={setEditing}
              onEdit={onEdit}
            />
            {state.hiddenCount > 0 && (
              <Button className="table-more" variant="default" onClick={state.showMore}>
                {t("続きを表示（残り{0}件）", state.hiddenCount)}
              </Button>
            )}
            <AddRowBar onAdd={addRow} />
          </div>
        </div>
        {menu.selection.ids.size > 0 && <SelectedRowsBar {...menu} />}
        <OpenedRow checkboxes={checkboxes} columns={columns} opened={opened} />
      </div>
    </>
  );
}
