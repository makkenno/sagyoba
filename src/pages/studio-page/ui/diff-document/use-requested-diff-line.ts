import { useRef } from "react";
import { readDiffFiles } from "#shared/diff-text.ts";
import { toDiffRows } from "#shared/diff-lines.ts";
import { showElement, showWhenDrawn, useRequestedLine } from "../requested-line/use-requested-line";
import { chunkSize } from "./diff-lines";

/** 検索の結果の行を見せる。返した ref を、ファイルを並べた要素に付ける。 */
export function useRequestedDiffLine(text: string, onOpenFile: (fileIndex: number) => void) {
  const filesRef = useRef<HTMLDivElement>(null);
  useRequestedLine((lineNumber) => {
    const place = findDiffPlace(text, lineNumber);
    if (place === undefined) return () => {};
    const { fileIndex, rowIndex } = place;
    const findFile = () => filesRef.current?.querySelectorAll(":scope > .diff-file")[fileIndex];
    if (rowIndex === undefined) {
      const file = findFile();
      if (file) showElement(file, [...file.querySelectorAll(":scope > button")]);
      return () => {};
    }
    return showWhenDrawn(
      () => {
        const row = findFile()?.querySelector<HTMLElement>(`[data-row="${rowIndex}"]`);
        // 行は、見える所に近づくまで描かれないので、まとまりの所まで先に動かす。
        const chunk = findFile()?.querySelectorAll(".diff-chunk")[Math.floor(rowIndex / chunkSize)];
        if (!row) chunk?.scrollIntoView({ behavior: "instant", block: "start" });
        return row;
      },
      () => {
        onOpenFile(fileIndex);
      },
    );
  });
  return filesRef;
}

/**
 * ファイルの行（1から）が、何番目のファイルの何番目の行か。ファイルの名前などの行なら、rowIndex はない。
 * コミットの説明のような、画面に出さない行なら undefined。
 */
function findDiffPlace(text: string, lineNumber: number) {
  const lines = text.split("\n");
  // 差分は上から順に読むので、その行までを読むと、最後に読んだ所がその行になる。
  const before = readLastPlace(lines.slice(0, lineNumber - 1));
  const place = readLastPlace(lines.slice(0, lineNumber));
  const { fileIndex, rowCount } = place;
  if (fileIndex !== -1 && rowCount === 0) return { fileIndex, rowIndex: undefined };
  const isRow = fileIndex !== before.fileIndex || rowCount !== before.rowCount;
  return isRow ? { fileIndex, rowIndex: rowCount - 1 } : undefined;
}

function readLastPlace(lines: readonly string[]) {
  const files = readDiffFiles(lines.join("\n"));
  const file = files.at(-1);
  const rowCount = file === undefined || file.hidden !== undefined ? 0 : toDiffRows(file).length;
  return { fileIndex: files.length - 1, rowCount };
}
