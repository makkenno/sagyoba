import { useRef } from "react";
import { readDiffFiles } from "#shared/diff-text.ts";
import { toDiffRows } from "#shared/diff-lines.ts";
import { showElement, showWhenDrawn, useRequestedLine } from "../requested-line/use-requested-line";
import { chunkSize } from "./diff-lines";

/** 検索の結果の行を見せる。返した ref を、ファイルを並べた要素に付ける。 */
export function useRequestedDiffLine(text: string, onOpenFile: (fileIndex: number) => void) {
  const filesRef = useRef<HTMLDivElement>(null);
  useRequestedLine((lineNumber) => {
    const { fileIndex, rowIndex } = findDiffPlace(text, lineNumber);
    const findFile = () => filesRef.current?.querySelectorAll(":scope > .diff-file")[fileIndex];
    const file = findFile();
    const heading = file?.querySelector(":scope > button");
    if (!file || !heading) return () => {};
    if (rowIndex === undefined) {
      showElement(file, [heading]);
      return () => {};
    }
    return showWhenDrawn(
      () => findFile()?.querySelector<HTMLElement>(`[data-row="${rowIndex}"]`),
      () => {
        onOpenFile(fileIndex);
        // 行は、見える所に近づくまで描かれない。
        const chunk = findFile()?.querySelectorAll(".diff-chunk")[Math.floor(rowIndex / chunkSize)];
        chunk?.scrollIntoView({ behavior: "instant", block: "start" });
      },
    );
  });
  return filesRef;
}

/** ファイルの行（1から）が、何番目のファイルの何番目の行か。行として出さない所なら、rowIndex はない。 */
function findDiffPlace(text: string, lineNumber: number) {
  // 差分は上から順に読むので、その行までを読むと、最後に読んだ所がその行になる。
  const files = readDiffFiles(text.split("\n").slice(0, lineNumber).join("\n"));
  const file = files.at(-1);
  const count = file === undefined || file.hidden !== undefined ? 0 : toDiffRows(file).length;
  return { fileIndex: files.length - 1, rowIndex: count === 0 ? undefined : count - 1 };
}
