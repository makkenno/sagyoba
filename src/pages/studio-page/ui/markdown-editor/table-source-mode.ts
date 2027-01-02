import { type EditorState, StateEffect, StateField, type Transaction } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { editedCell, finishCell } from "./edited-cell";
import { findTable } from "./find-table";

const sourceOpened = StateEffect.define<number>();

/** Markdown の文のまま書いている表の位置。表から出ると、なくなる。 */
export const tableSource = StateField.define<number | undefined>({
  create: () => {},
  update: (value, transaction) => {
    const opened = transaction.effects.findLast((effect) => effect.is(sourceOpened));
    if (opened !== undefined) return opened.value;
    const { changes, docChanged, selection, state } = transaction;
    if (!docChanged && selection === undefined) return value;
    if (value === undefined) return findTypedTable(transaction);
    const position = changes.mapPos(value);
    const { from, to } = readBlock(state, position);
    const { main } = state.selection;
    return main.from <= to && main.to >= from ? position : undefined;
  },
});

/** 手で打って表になったときは、打ち終わるまで、打った文のまま出す。 */
function findTypedTable(transaction: Transaction): number | undefined {
  const { state } = transaction;
  if (!transaction.isUserEvent("input.type") || state.field(editedCell) !== undefined) {
    return undefined;
  }
  return findTable(state, state.selection.main.head)?.from;
}

/** 表の範囲。書きかけで表でなくなっていれば、空の行までのまとまり。 */
function readBlock(state: EditorState, position: number) {
  const table = findTable(state, position);
  if (table !== undefined) return table;
  const { doc } = state;
  let first = doc.lineAt(position);
  let last = first;
  while (first.number > 1 && doc.line(first.number - 1).text.trim() !== "") {
    first = doc.line(first.number - 1);
  }
  while (last.number < doc.lines && doc.line(last.number + 1).text.trim() !== "") {
    last = doc.line(last.number + 1);
  }
  return { from: first.from, to: last.to };
}

export function isSourceOpen(state: EditorState, from: number, to: number): boolean {
  const position = state.field(tableSource);
  return position !== undefined && from <= position && position <= to;
}

/** 表を Markdown の文で書く。 */
export function editTableSource(view: EditorView, position: number): void {
  finishCell(view);
  view.dispatch({
    effects: sourceOpened.of(position),
    scrollIntoView: true,
    selection: { anchor: position },
  });
  view.focus();
}
