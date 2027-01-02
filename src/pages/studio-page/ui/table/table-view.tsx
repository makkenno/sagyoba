import { useState } from "react";
import { toTableSource, type TableDocument } from "../../../../entities/flowchart";
import { addTableColumn, readTable, type TableEdit } from "../../../../entities/table";
import { t } from "../../../../shared/lib/i18n";
import { HistoryButtons } from "../pane-chrome/history-buttons";
import { PaneTools } from "../pane-chrome/pane-tools";
import type { HtmlAnswers } from "../html-document/use-html-answers";
import { EmptyTable } from "./empty-table";
import { TableSheet } from "./table-sheet";
import { useShownText } from "./use-shown-text";
import "./table.css";

type TableViewProps = {
  readonly answers: HtmlAnswers;
  readonly document: TableDocument;
  readonly onEdit: (edit: TableEdit) => Promise<void>;
};

/** TSV の表の画面。1行目を列の名前、2行目からを1件ずつの行として出す。 */
export function TableView({ answers, document, onEdit }: TableViewProps) {
  const { edit, source } = useShownText(toTableSource(document), onEdit);
  const [isStarted, setIsStarted] = useState(false);
  const table = readTable(source);

  return (
    <section aria-label={document.title} className="app-panel table-document">
      <PaneTools>
        <HistoryButtons size="md" />
      </PaneTools>
      {table.columns.length === 0 ? (
        <EmptyTable
          onAddColumn={() => {
            setIsStarted(true);
            edit(addTableColumn(t("列 {0}", 1)));
          }}
          onEdit={edit}
        />
      ) : (
        <TableSheet
          answers={answers}
          isStarted={isStarted}
          label={document.title}
          table={table}
          onEdit={edit}
        />
      )}
    </section>
  );
}
