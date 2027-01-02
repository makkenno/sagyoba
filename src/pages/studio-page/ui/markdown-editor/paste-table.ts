import { syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { readCopiedCells } from "../../../../entities/table";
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
    insertTable(view, toTableSource(cells));
    return true;
  },
});

/** カーソルのある空の行を、表にする。前後の文とつながると、表にならないか、後ろの文まで表の行になる。 */
function insertTable(view: EditorView, source: string): void {
  const { doc, selection } = view.state;
  const { from, number, to } = doc.lineAt(selection.main.head);
  const isBlankLine = (line: number) => line < 1 || doc.line(line).text.trim() === "";
  const isLast = number === doc.lines;
  const before = isBlankLine(number - 1) ? "" : "\n";
  const after = isLast || !isBlankLine(number + 1) ? "\n" : "";
  const insert = before + source + after;
  view.dispatch({
    changes: { from, insert, to },
    scrollIntoView: true,
    // 表の次の行に置く。
    selection: { anchor: from + insert.length + (after === "" ? 1 : 0) },
    userEvent: "input.paste",
  });
}

/** コードなどの外の、空の行か。 */
function isBlankPlace(state: EditorState, position: number): boolean {
  if (state.doc.lineAt(position).text.trim() !== "") return false;
  const { name } = syntaxTree(state).resolveInner(position, 1);
  const before = syntaxTree(state).resolveInner(position, -1).name;
  return ![name, before].some((found) => /Code|HTML|Table/u.test(found));
}

/** 表だけを写したものなら、そのセル。タブで字下げしたコードや、表の混ざった文章では undefined。 */
function readWholeTable(data: DataTransfer): readonly (readonly string[])[] | undefined {
  const cells = readCopiedCells(data.getData("text/plain"));
  const [header = []] = cells;
  const isEven = header.length > 1 && cells.every((row) => row.length === header.length);
  const isFromTable = /<table[\s>]/iu.test(data.getData("text/html"));
  return isEven && (isFromTable || header[0] !== "") ? cells : undefined;
}
