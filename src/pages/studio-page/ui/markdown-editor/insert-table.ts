import { syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";

/**
 * カーソルのある行を表に変えて、表の位置を返す。
 * 前後の文とつながると、表にならないか、後ろの文まで表の行になる。
 */
export function insertTable(view: EditorView, source: string, userEvent: string): number {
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
    userEvent,
  });
  return from + before.length;
}

/** position が、コード、HTML、表の外か。 */
export function isOutsideBlocks(state: EditorState, position: number): boolean {
  const { name } = syntaxTree(state).resolveInner(position, 1);
  const before = syntaxTree(state).resolveInner(position, -1).name;
  return ![name, before].some((found) => /Code|HTML|Table/u.test(found));
}
