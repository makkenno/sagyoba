import type { EditorView } from "@codemirror/view";
import { addColumn, addRow } from "./table-commands";
import { moveColumn, moveRow } from "./table-moves";
import { editTableSource } from "./table-source-mode";

export type NoteTablePlace = {
  /** 表を出している所。 */
  readonly dom: HTMLElement;
  readonly readView: () => EditorView | undefined;
};

/** その表に、操作をする。 */
export function toRun({ dom, readView }: NoteTablePlace) {
  return (command: (view: EditorView, position: number) => void) => {
    const view = readView();
    if (view !== undefined) command(view, view.posAtDOM(dom));
  };
}

/** 表の端のボタンと、ドラッグの操作。 */
export function toTableActions(place: NoteTablePlace) {
  const run = toRun(place);
  return {
    editSource: () => {
      run(editTableSource);
    },
    onAddColumn: () => {
      run(addColumn);
    },
    onAddRow: () => {
      run(addRow);
    },
    onMoveColumn: (from: number, to: number) => {
      run((view, position) => {
        moveColumn(view, position, { from, to });
      });
    },
    onMoveRow: (from: number, to: number) => {
      run((view, position) => {
        moveRow(view, position, { from, to });
      });
    },
  };
}
