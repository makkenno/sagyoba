import type { ClipboardEvent, FocusEvent, KeyboardEvent, MouseEvent } from "react";
import {
  pasteTableCells,
  setTableCell,
  type TableEdit,
  type TableRow,
} from "../../../../entities/table";
import type { NextCell } from "./cell-input";
import { toCellLookup } from "./cell-lookup";
import { toCellWriting, type GridCellsInput } from "./cell-writing";
import { readCopiedTable } from "./copied-table";
import type { CellPlace, RowActions } from "./table-row-view";
import { readCell, useCellFocus, type FocusMove } from "./use-cell-focus";

type CopiedCells = readonly (readonly string[])[];

const arrows: Readonly<Record<string, FocusMove | undefined>> = {
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
};

/** セルを押す、キーで移る、写す、貼り付ける操作。 */
export function useGridCells(input: GridCellsInput) {
  const { gridRef, onChangeEditing, onEdit, onEnterCell, rows } = input;
  const focus = useCellFocus(gridRef);
  const lookup = toCellLookup(input);
  const { check, finish, headerActions, stay } = toCellWriting(input, { focus, lookup });
  /** セルを書き始める。チェックボックスなら、印を切り替える。 */
  const start = (place: CellPlace) => {
    const isChecked = lookup.readBox(place);
    if (isChecked === undefined) onChangeEditing(place);
    else check(place, !isChecked);
  };
  const paste = (place: CellPlace, cells: CopiedCells) => {
    onEdit(pasteTableCells(toPastePlace(place, rows), cells));
  };
  const rowActions = toRowActions(input, { check, finish, paste, stay });

  const gridProps = {
    // 矢印キーで移れる表であることを、読み上げに伝える。
    role: "grid",
    onBlur: focus.onBlur,
    onClick: ({ target }: MouseEvent) => {
      // チェックボックスそのものを押したときは、onCheck で受け取る。
      if (target instanceof HTMLInputElement) return;
      // リンクは、押すと開く。書くときは、セルのほかの所を押すか、キーで入る。
      if (target instanceof Element && target.closest("a, button") !== null) return;
      const place = lookup.findPlace(target);
      // 文を選んで写せるよう、ドラッグで選んだときは入力欄にしない。
      if (place !== undefined && !hasSelection()) start(place);
    },
    onCopy: (event: ClipboardEvent) => {
      const place = lookup.findPlace(event.target);
      if (place === undefined || !isCellItself(event.target) || hasSelection()) return;
      event.preventDefault();
      // リンクも、書いたままの形で写す。
      event.clipboardData.setData("text/plain", lookup.readText(place));
    },
    onFocus: (event: FocusEvent) => {
      focus.onFocus(event);
      if (readCell(event.target) !== undefined) onEnterCell();
    },
    onKeyDown: (event: KeyboardEvent) => {
      // 入力欄やボタンの中のキーは、そちらで受け取る。
      if (!isCellItself(event.target) || hasModifier(event)) return;
      const cell = readCell(event.target);
      const place = lookup.findPlace(event.target);
      if (cell === undefined || place === undefined) return;
      const isBox = lookup.readBox(place) !== undefined;
      const action = toKeyAction(event, isBox, {
        clear: () => {
          onEdit(setTableCell(place.rowId, place.columnId, ""));
        },
        move: (to) => {
          focus.move(cell, to);
        },
        pass: (next) => {
          finish(place, (source) => source, next);
        },
        write: () => {
          start(place);
        },
      });
      if (action === undefined) return;
      event.preventDefault();
      action();
    },
    onPaste: (event: ClipboardEvent) => {
      const place = lookup.findPlace(event.target);
      if (place === undefined || !isCellItself(event.target)) return;
      event.preventDefault();
      const text = event.clipboardData.getData("text/plain").replace(/\r?\n$/u, "");
      paste(place, readCopiedTable(event.clipboardData) ?? [[text]]);
    },
  };

  return { gridProps, headerActions, rowActions, tabCell: toTabCell(focus.tabCell, rows) };
}

/** 行の中の、入力欄、チェックボックス、ボタンの操作。 */
function toRowActions(
  { onChangeEditing, onEdit }: GridCellsInput,
  actions: {
    readonly check: (place: CellPlace, isChecked: boolean) => void;
    readonly finish: (place: CellPlace, edit: TableEdit, next: NextCell) => void;
    readonly paste: (place: CellPlace, cells: CopiedCells) => void;
    readonly stay: (place: CellPlace) => void;
  },
): RowActions {
  return {
    onCheck: actions.check,
    onCommit: (place, text, next) => {
      const edit = setTableCell(place.rowId, place.columnId, text);
      if (next !== undefined) {
        actions.finish(place, edit, next);
        return;
      }
      onEdit(edit);
      onChangeEditing();
    },
    onPasteCells: (place, cells) => {
      actions.paste(place, cells);
      actions.stay(place);
    },
  };
}

/** 貼り付けるのは、押したセルの行から下の、画面に出ている行。 */
function toPastePlace({ columnId, rowId }: CellPlace, rows: readonly TableRow[]) {
  const from = rows.findIndex(({ id }) => id === rowId);
  return { columnId, rowIds: rows.slice(from).map(({ id }) => id) };
}

function toKeyAction(
  { key, shiftKey }: Pick<KeyboardEvent, "key" | "shiftKey">,
  isCheckbox: boolean,
  actions: {
    readonly clear: () => void;
    readonly move: (to: FocusMove) => void;
    /** 何も書かずに、Tab で隣のセルへ移る。 */
    readonly pass: (next: NextCell) => void;
    readonly write: () => void;
  },
): (() => void) | undefined {
  const to = arrows[key];
  if (to !== undefined) {
    return () => {
      actions.move(to);
    };
  }
  const keyActions: Readonly<Partial<Record<string, () => void>>> = {
    Backspace: actions.clear,
    Delete: actions.clear,
    Enter: actions.write,
    F2: actions.write,
  };
  const boxActions: Readonly<Partial<Record<string, () => void>>> = {
    " ": actions.write,
    // 文のセルから Tab で来たときに、そのまま次の文のセルへ進めるようにする。
    Tab: () => {
      actions.pass(shiftKey ? "left" : "next");
    },
  };
  return keyActions[key] ?? (isCheckbox ? boxActions[key] : undefined);
}

/** Tab キーで表に入ったときのセル。前にいたセルが隠れていれば、左上のセル。 */
function toTabCell(last: ReturnType<typeof useCellFocus>["tabCell"], rows: readonly TableRow[]) {
  if (last !== undefined && rows.some(({ number }) => number === last.row)) return last;
  return { column: 0, row: rows.at(0)?.number };
}

function isCellItself(target: EventTarget): target is HTMLElement {
  return target instanceof HTMLElement && target.matches(".table-cell");
}

function hasModifier({ altKey, ctrlKey, metaKey }: KeyboardEvent): boolean {
  return altKey || ctrlKey || metaKey;
}

function hasSelection(): boolean {
  return document.getSelection()?.isCollapsed === false;
}
