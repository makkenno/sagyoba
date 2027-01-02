import type { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { readCopiedCells } from "../../../../entities/table";
import { insertTable, isOutsideBlocks } from "./insert-table";
import { toTableSource } from "./table-lines";

/** 空の行に、表計算ソフトなどのセルを貼り付けると、表にする。1行目を見出しにする。 */
export const pasteTable = EditorView.domEventHandlers({
  paste: (event, view) => {
    const { state } = view;
    const { empty, head } = state.selection.main;
    if (event.clipboardData === null || !empty || !isBlankPlace(state, head)) return false;
    const cells = readWholeTable(event.clipboardData);
    if (cells === undefined) return false;
    event.preventDefault();
    insertTable(view, toTableSource(cells), "input.paste");
    return true;
  },
});

/** コードなどの外の、空の行か。 */
function isBlankPlace(state: EditorState, position: number): boolean {
  return state.doc.lineAt(position).text.trim() === "" && isOutsideBlocks(state, position);
}

/** 表だけを写したものなら、そのセル。タブで字下げしたコードや、表の混ざった文章では undefined。 */
function readWholeTable(data: DataTransfer): readonly (readonly string[])[] | undefined {
  const cells = readCopiedCells(data.getData("text/plain"));
  const [header = []] = cells;
  const isEven = header.length > 1 && cells.every((row) => row.length === header.length);
  const isFromTable = /<table[\s>]/iu.test(data.getData("text/html"));
  return isEven && (isFromTable || header[0] !== "") ? cells : undefined;
}
