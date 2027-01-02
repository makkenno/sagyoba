import { redo, undo } from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";
import type { KeyboardEvent } from "react";
import { findArrowMove } from "../table-controls/arrow-move";
import { editedCell } from "./edited-cell";
import { type CellMove, leaveTable, moveCell } from "./table-commands";

const moveTo = (move: CellMove) => (view: EditorView) => {
  moveCell(view, move);
};

/** 元に戻して、書いているセルがなくなったら、ノートで続きを書けるようにする。 */
const moveInHistory = (command: (view: EditorView) => boolean) => (view: EditorView) => {
  command(view);
  if (view.state.field(editedCell) === undefined) view.focus();
};

const commands: Readonly<Partial<Record<string, (view: EditorView) => unknown>>> = {
  Enter: moveTo("below"),
  Escape: leaveTable,
  "Mod-Shift-z": moveInHistory(redo),
  "Mod-y": moveInHistory(redo),
  "Mod-z": moveInHistory(undo),
  "Shift-Tab": moveTo("previous"),
  Tab: moveTo("next"),
};

/** 表のセルを書いているあいだの、キーの操作。 */
export function findCellCommand(event: KeyboardEvent<HTMLTextAreaElement>) {
  return findCommand(event) ?? findArrowCommand(event);
}

function findCommand(event: KeyboardEvent): ((view: EditorView) => unknown) | undefined {
  const { ctrlKey, key, metaKey, shiftKey } = event;
  const modifier = ctrlKey || metaKey ? "Mod-" : "";
  return commands[
    `${modifier}${shiftKey ? "Shift-" : ""}${key.length === 1 ? key.toLowerCase() : key}`
  ];
}

const arrowMoves = { down: "below", left: "previous", right: "right", up: "above" } as const;

/** 文の端で矢印キーを押すと、隣のセルへ移る。上下の端のセルからは、表の外へ出る。 */
function findArrowCommand(event: KeyboardEvent<HTMLTextAreaElement>) {
  const move = findArrowMove(event);
  return move === undefined ? undefined : moveTo(arrowMoves[move]);
}
