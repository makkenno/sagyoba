import type { ClipboardEvent, KeyboardEvent, MouseEvent, RefObject } from "react";
import {
  pasteTableCells,
  setTableCell,
  type Table,
  type TableEdit,
  type TableRow,
} from "../../../../entities/flowchart";
import type { NextCell } from "./cell-input";
import { readCopiedTable } from "./copied-table";
import type { CellPlace, RowActions } from "./table-row-view";
import { readCell, useCellFocus } from "./use-cell-focus";

type GridCellsInput = {
  readonly columns: Table["columns"];
  readonly editing: CellPlace | undefined;
  readonly gridRef: RefObject<HTMLElement | null>;
  readonly onChangeEditing: (place?: CellPlace) => void;
  readonly onEdit: (edit: TableEdit) => void;
  readonly onOpenRow: (rowId: string) => void;
  /** 画面に出ている行。 */
  readonly rows: readonly TableRow[];
};

const arrows: Readonly<Record<string, NextCell | "up" | undefined>> = {
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
};

/** セルを押す、キーで移る、写す、貼り付ける操作。 */
export function useGridCells(input: GridCellsInput) {
  const { columns, editing, gridRef, onChangeEditing, onEdit, onOpenRow, rows } = input;
  const focus = useCellFocus(gridRef);

  const toPlace = (target: EventTarget): CellPlace | undefined => {
    const cell = readCell(target);
    const row = rows.find(({ number }) => number === cell?.row);
    const column = cell === undefined ? undefined : columns.at(cell.column);
    return column === undefined || row === undefined
      ? undefined
      : { columnId: column.id, rowId: row.id };
  };
  const paste = ({ columnId, rowId }: CellPlace, cells: readonly (readonly string[])[]) => {
    const from = rows.findIndex(({ id }) => id === rowId);
    onEdit(pasteTableCells({ columnId, rowIds: rows.slice(from).map(({ id }) => id) }, cells));
  };
  const finish = ({ columnId, rowId }: CellPlace, next: NextCell) => {
    const row = rows.find(({ id }) => id === rowId);
    const column = columns.findIndex(({ id }) => id === columnId);
    if (row !== undefined) focus.move({ column, row: row.number }, next);
    onChangeEditing();
  };
  const rowActions: RowActions = {
    onCancel: () => {
      if (editing !== undefined) finish(editing, "stay");
    },
    onCommit: (place, text, next) => {
      onEdit(setTableCell(place.rowId, place.columnId, text));
      if (next === undefined) onChangeEditing();
      else finish(place, next);
    },
    onOpen: onOpenRow,
    onPasteCells: (place, cells) => {
      paste(place, cells);
      finish(place, "stay");
    },
  };

  const gridProps = {
    // 矢印キーで移れる表であることを、読み上げに伝える。
    role: "grid",
    onBlur: focus.onBlur,
    onClick: ({ target }: MouseEvent) => {
      // リンクは、押すと開く。書くときは、セルのほかの所を押すか、キーで入る。
      if (target instanceof Element && target.closest("a, button") !== null) return;
      const place = toPlace(target);
      // 文を選んで写せるよう、ドラッグで選んだときは入力欄にしない。
      if (place !== undefined && !hasSelection()) onChangeEditing(place);
    },
    onCopy: (event: ClipboardEvent) => {
      if (!isCellItself(event.target) || hasSelection()) return;
      event.preventDefault();
      event.clipboardData.setData("text/plain", readWrittenText(rows, event.target));
    },
    onFocus: focus.onFocus,
    onKeyDown: (event: KeyboardEvent) => {
      // 入力欄やボタンの中のキーは、そちらで受け取る。
      if (!isCellItself(event.target) || event.altKey || event.ctrlKey || event.metaKey) return;
      const cell = readCell(event.target);
      const place = toPlace(event.target);
      if (cell === undefined || place === undefined) return;
      const action = toKeyAction(event.key, {
        clear: () => {
          onEdit(setTableCell(place.rowId, place.columnId, ""));
        },
        move: (to) => {
          focus.move(cell, to);
        },
        write: () => {
          onChangeEditing(place);
        },
      });
      if (action === undefined) return;
      event.preventDefault();
      action();
    },
    onPaste: (event: ClipboardEvent) => {
      const place = toPlace(event.target);
      if (place === undefined || !isCellItself(event.target)) return;
      event.preventDefault();
      const text = event.clipboardData.getData("text/plain").replace(/\r?\n$/u, "");
      paste(place, readCopiedTable(event.clipboardData) ?? [[text]]);
    },
  };

  return { gridProps, rowActions, tabCell: toTabCell(focus.tabCell, rows) };
}

function toKeyAction(
  key: string,
  actions: {
    readonly clear: () => void;
    readonly move: (to: NextCell | "up") => void;
    readonly write: () => void;
  },
): (() => void) | undefined {
  const to = arrows[key];
  if (to !== undefined) {
    return () => {
      actions.move(to);
    };
  }
  if (key === "Enter" || key === "F2") return actions.write;
  return key === "Backspace" || key === "Delete" ? actions.clear : undefined;
}

/** Tab キーで表に入ったときのセル。前にいたセルが隠れていれば、左上のセル。 */
function toTabCell(last: ReturnType<typeof useCellFocus>["tabCell"], rows: readonly TableRow[]) {
  if (last !== undefined && rows.some(({ number }) => number === last.row)) return last;
  return { column: 0, row: rows.at(0)?.number };
}

/** セルに書いてある文。リンクも、書いたままの形で写す。 */
function readWrittenText(rows: readonly TableRow[], target: HTMLElement): string {
  const cell = readCell(target);
  const row = rows.find(({ number }) => number === cell?.row);
  return cell === undefined || row === undefined ? "" : row.cells[cell.column];
}

function isCellItself(target: EventTarget): target is HTMLElement {
  return target instanceof HTMLElement && target.matches(".table-cell");
}

function hasSelection(): boolean {
  return document.getSelection()?.isCollapsed === false;
}
