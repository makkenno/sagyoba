import type { FocusEvent, KeyboardEvent, MouseEvent } from "react";
import { setTableCell, type TableEdit, type TableRow } from "../../../../entities/table";
import { hasSelection, isCellItself, toCellClipboard } from "./cell-clipboard";
import type { NextCell } from "./cell-input";
import { toCellLookup } from "./cell-lookup";
import { toCellWriting, type GridCellsInput } from "./cell-writing";
import type { CellPlace, RowActions } from "./table-row-view";
import { readCell, useCellFocus, type FocusMove } from "./use-cell-focus";
import { useCellRange } from "./use-cell-range";

type CopiedCells = readonly (readonly string[])[];

const arrows: Readonly<Record<string, FocusMove | undefined>> = {
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
};

/** セルを押す、キーで移る、写す、貼り付ける操作。 */
export function useGridCells(input: GridCellsInput) {
  const { gridRef, onChangeEditing, onEnterCell, rows } = input;
  const focus = useCellFocus(gridRef);
  const lookup = toCellLookup(input);
  const { check, finish, headerActions, stay } = toCellWriting(input, { focus, lookup });
  /** セルを書き始める。チェックボックスなら、印を切り替える。 */
  const start = (place: CellPlace) => {
    const isChecked = lookup.readBox(place);
    if (isChecked === undefined) onChangeEditing(place);
    else check(place, !isChecked);
  };
  const range = useCellRange(input, { focus, lookup });
  const { clipboardProps, paste } = toCellClipboard(input, { lookup, range });
  const rowActions = toRowActions(input, { check, finish, paste, stay });

  const gridProps = {
    // 矢印キーで移れる表であることを、読み上げに伝える。
    role: "grid",
    ...clipboardProps,
    onBlur: (event: FocusEvent) => {
      focus.onBlur(event);
      // ほかのウィンドウへ移っただけなら、選んだままにする。
      if (event.target.isConnected && document.activeElement !== event.target) range.clear();
    },
    onClick: ({ target }: MouseEvent) => {
      if (range.wasSelecting()) return;
      // チェックボックスそのものを押したときは、onCheck で受け取る。
      if (target instanceof HTMLInputElement) return;
      // リンクは、押すと開く。書くときは、セルのほかの所を押すか、キーで入る。
      if (target instanceof Element && target.closest("a, button") !== null) return;
      const place = lookup.findPlace(target);
      // 文を選んで写せるよう、ドラッグで選んだときは入力欄にしない。
      if (place !== undefined && !hasSelection()) start(place);
    },
    onFocus: (event: FocusEvent) => {
      focus.onFocus(event);
      if (readCell(event.target) === undefined) return;
      onEnterCell();
      range.leave(isCellItself(event.target) ? lookup.findPlace(event.target) : undefined);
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
          const { columnIds, rowIds } = range.readBlock(place);
          range.empty(rowIds, columnIds);
        },
        move: (to) => {
          focus.move(cell, to);
        },
        leave: range.clear,
        pass: (next) => {
          finish(place, (source) => source, next);
        },
        stretch: (to) => {
          range.stretch(place, to);
        },
        write: () => {
          range.clear();
          start(place);
        },
      });
      if (action === undefined) return;
      event.preventDefault();
      action();
    },
    onMouseDown: range.press,
  };

  return {
    gridProps,
    headerActions,
    /** まとめて選んだセルの、画面に出ている順の端。 */
    rangeCorners: range.corners,
    rowActions,
    tabCell: toTabCell(focus.tabCell, rows),
  };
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

function toKeyAction(
  { key, shiftKey }: Pick<KeyboardEvent, "key" | "shiftKey">,
  isCheckbox: boolean,
  actions: {
    readonly clear: () => void;
    /** まとめて選ぶのをやめる。 */
    readonly leave: () => void;
    readonly move: (to: FocusMove) => void;
    /** 何も書かずに、Tab で隣のセルへ移る。 */
    readonly pass: (next: NextCell) => void;
    readonly stretch: (to: FocusMove) => void;
    readonly write: () => void;
  },
): (() => void) | undefined {
  const to = arrows[key];
  if (to !== undefined) {
    return () => {
      if (shiftKey) actions.stretch(to);
      else actions.move(to);
    };
  }
  const keyActions: Readonly<Partial<Record<string, () => void>>> = {
    Backspace: actions.clear,
    Delete: actions.clear,
    Enter: actions.write,
    Escape: actions.leave,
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

function hasModifier({ altKey, ctrlKey, metaKey }: KeyboardEvent): boolean {
  return altKey || ctrlKey || metaKey;
}
