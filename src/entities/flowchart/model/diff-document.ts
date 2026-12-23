import { readDiffFiles, readDiffSource, type DiffFile } from "#shared/diff-text.ts";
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

const readFiles = new WeakMap<DiffDocument, readonly DiffFile[]>();

/** 差分の中のファイル。画面のあちこちで使うので、同じ差分は1度だけ読む。 */
export function readDiffDocument(document: DiffDocument): readonly DiffFile[] {
  const files = readFiles.get(document) ?? readDiffFiles(document.text);
  readFiles.set(document, files);
  return files;
}
