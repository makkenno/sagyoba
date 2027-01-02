import type { EditorView } from "@codemirror/view";
import { ActionIcon } from "@mantine/core";
import { Code } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";
import { TableControls } from "../table-controls/table-controls";
import { MarkdownPreview } from "./markdown-preview";
import { NoteColumnMenu, NoteRowMenu } from "./note-table-menus";
import type { CellDraft } from "./rendered-blocks";
import { TableCellInput } from "./table-cell-input";
import { addColumn, addRow } from "./table-commands";
import { editTableSource } from "./table-source-mode";

type NoteTableProps = {
  readonly cell: CellDraft | undefined;
  readonly dom: HTMLElement;
  /** 表をまたいで文を選んでいるか。 */
  readonly isSelected: boolean;
  readonly onOpenFile: (name: string) => boolean;
  readonly readView: () => EditorView | undefined;
  readonly text: string;
};

/** ノートの表。押したセルを、表のまま書き換えられる。端の「＋」と「⋮⋮」で、行と列を変えられる。 */
export function NoteTable({ cell, dom, isSelected, onOpenFile, readView, text }: NoteTableProps) {
  const run = (command: (view: EditorView, position: number) => void) => {
    const view = readView();
    if (view !== undefined) command(view, view.posAtDOM(dom));
  };
  return (
    <div className="note-table" data-selected={isSelected}>
      <TableControls
        renderColumnMenu={(column) => (
          <NoteColumnMenu column={column} dom={dom} readView={readView} />
        )}
        editing={cell}
        renderRowMenu={(row) => <NoteRowMenu row={row} run={run} />}
        onAddColumn={() => {
          run(addColumn);
        }}
        onAddRow={() => {
          run(addRow);
        }}
      >
        <MarkdownPreview
          cellInput={cell && <TableCellInput key={cell.key} readView={readView} text={cell.text} />}
          text={text}
          onOpenFile={onOpenFile}
        />
      </TableControls>
      <ActionIcon
        aria-label={t("表を Markdown で編集")}
        className="note-table-source-button"
        color="gray"
        size="sm"
        title={t("表を Markdown で編集")}
        variant="default"
        onClick={() => {
          run(editTableSource);
        }}
      >
        <Code size={14} />
      </ActionIcon>
    </div>
  );
}
