import { t } from "../../../shared/lib/i18n";
import type { TableDocument } from "./markdown-types";
import { untitledImportTitles } from "./untitled-import";

/** 「新規作成」から作る表。すぐ書き始められるよう、空の行を1つ入れておく。 */
export const tableTemplate: TableDocument = {
  createdAt: "",
  id: "table-template",
  text: `${[t("名前"), t("状態"), t("メモ")].join("\t")}\n\t\t\n`,
  title: t("テーブル"),
  type: "table",
  updatedAt: "",
};

export function createTableFromTemplate(
  template: TableDocument,
  { id, now, title }: { readonly id: string; readonly now: string; readonly title: string },
): TableDocument {
  return { ...template, createdAt: now, id, title, updatedAt: now };
}

/** 同期する .tsv ファイルを読む。名前を書く所がないので、付けた名前がなければ、ファイルの名前を使う。 */
export function importTableDocument(text: string): TableDocument {
  const now = new Date().toISOString();
  return {
    createdAt: now,
    id: crypto.randomUUID(),
    text,
    title: untitledImportTitles.table,
    type: "table",
    updatedAt: now,
  };
}

/** 表を変える。いつも今の文をもとに変えるので、届いた変更を消さない。改行の書き方は、元のファイルに合わせる。 */
export function editTableDocument(
  document: TableDocument,
  edit: (source: TableSource) => TableSource,
): TableDocument {
  const usesCrlf = document.text.includes("\r\n");
  const source = toTableSource(document);
  const { nameColumn, text } = edit(source);
  if (text === source.text && nameColumn === source.nameColumn) return document;
  return { ...document, nameColumn, text: usesCrlf ? text.replaceAll("\n", "\r\n") : text };
}

type TableSource = Pick<TableDocument, "nameColumn" | "text">;

/** 読むための文と、行の名前になる列。改行を1つの書き方にそろえる。 */
export function toTableSource({ nameColumn, text }: TableSource): TableSource {
  return { nameColumn, text: text.replaceAll("\r\n", "\n") };
}
