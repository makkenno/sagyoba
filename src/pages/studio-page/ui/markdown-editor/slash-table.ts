import type { CompletionContext, CompletionResult } from "@codemirror/autocomplete";
import type { EditorView } from "@codemirror/view";
import { t } from "../../../../shared/lib/i18n";
import { editCell } from "./edited-cell";
import { insertTable, isOutsideBlocks } from "./insert-table";
import { toTableSource } from "./table-lines";

/** 表を探すときの打ち方。変換する前の読みでも見つける。 */
const tableNames = ["表", "ひょう", "hyou", "テーブル", "table"];

const emptyTable = toTableSource([
  ["", ""],
  ["", ""],
]);

/** 行に「/表」とだけ打つと、空の表を選べる。日本語の入力のままの「／」でもよい。 */
export function toTableOption({ pos, state }: CompletionContext): CompletionResult {
  const { from, text, to } = state.doc.lineAt(pos);
  const query = /^[/／](.*)$/u.exec(text)?.[1]?.toLowerCase();
  const isNamed = query !== undefined && tableNames.some((name) => name.startsWith(query));
  if (!isNamed || pos !== to || !isOutsideBlocks(state, pos)) {
    return { from: pos, options: [] };
  }
  return {
    filter: false,
    from,
    options: [{ apply: startTable, detail: t("2列×2行"), label: t("表") }],
  };
}

/** 打った行を空の表に変えて、最初のセルを書き始める。 */
function startTable(view: EditorView): void {
  const position = insertTable(view, emptyTable, "input.complete");
  editCell(view, position, { column: 0, row: 0 });
}
