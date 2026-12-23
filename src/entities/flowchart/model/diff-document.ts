import { readDiffSource } from "./diff-text";
import type { DiffDocument } from "./markdown-types";
import { untitledImportTitles } from "./untitled-import";

/** 同期する .diff ファイルを読む。画面では見るだけで、書き換えない。 */
export function importDiffDocument(text: string): DiffDocument {
  const now = new Date().toISOString();
  return {
    createdAt: now,
    id: crypto.randomUUID(),
    text,
    title: readDiffSource(text).title ?? untitledImportTitles.diff,
    type: "diff",
    updatedAt: now,
  };
}
