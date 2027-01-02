import type { ClipboardEvent } from "react";
import { pasteTableCells, type TableRow } from "../../../../entities/table";
import type { toCellLookup } from "./cell-lookup";
import type { GridCellsInput } from "./cell-writing";
import { toCopiedHtml, toCopiedText } from "./copied-cells";
import { readCopiedTable } from "./copied-table";
import type { CellPlace } from "./table-row-view";
import type { useCellRange } from "./use-cell-range";

type CopiedCells = readonly (readonly string[])[];

type CopiedBlock = ReturnType<ReturnType<typeof useCellRange>["readBlock"]>;

type CellClipboardTools = {
  readonly lookup: ReturnType<typeof toCellLookup>;
  readonly range: ReturnType<typeof useCellRange>;
};

/** フォーカスのあるセルか、まとめて選んだセルを、写す、切り取る、貼り付ける操作。 */
export function toCellClipboard(
  { onEdit, rows }: GridCellsInput,
  { lookup, range }: CellClipboardTools,
) {
  const paste = (place: CellPlace, cells: CopiedCells) => {
    onEdit(pasteTableCells(toPastePlace(place, rows), cells));
  };
  /** 写した行と列。入力欄の中や、文を選んでいるときは、何もせずにブラウザに任せる。 */
  const copy = (event: ClipboardEvent, onCopied?: (block: CopiedBlock) => void) => {
    const { clipboardData, target } = event;
    const place = lookup.findPlace(target);
    if (place === undefined || !isCellItself(target) || hasSelection()) return;
    event.preventDefault();
    const block = range.readBlock(place);
    // リンクも、書いたままの形で写す。
    const cells = block.rowIds.map((rowId) =>
      block.columnIds.map((columnId) => lookup.readText({ columnId, rowId })),
    );
    clipboardData.setData("text/plain", block.isRange ? toCopiedText(cells) : cells[0][0]);
    if (block.isRange) clipboardData.setData("text/html", toCopiedHtml(cells));
    onCopied?.(block);
  };
  return {
    clipboardProps: {
      onCopy: (event: ClipboardEvent) => {
        copy(event);
      },
      onCut: (event: ClipboardEvent) => {
        copy(event, ({ columnIds, rowIds }) => {
          range.empty(rowIds, columnIds);
        });
      },
      onPaste: (event: ClipboardEvent) => {
        const place = lookup.findPlace(event.target);
        if (place === undefined || !isCellItself(event.target)) return;
        event.preventDefault();
        const text = event.clipboardData.getData("text/plain").replace(/\r?\n$/u, "");
        const { columnIds, rowIds } = range.readBlock(place);
        const corner = { columnId: columnIds[0], rowId: rowIds[0] };
        paste(corner, readCopiedTable(event.clipboardData) ?? [[text]]);
      },
    },
    paste,
  };
}

/** 貼り付けるのは、押したセルの行から下の、画面に出ている行。 */
function toPastePlace({ columnId, rowId }: CellPlace, rows: readonly TableRow[]) {
  const from = rows.findIndex(({ id }) => id === rowId);
  return { columnId, rowIds: rows.slice(from).map(({ id }) => id) };
}

export function isCellItself(target: EventTarget): target is HTMLElement {
  return target instanceof HTMLElement && target.matches(".table-cell");
}

export function hasSelection(): boolean {
  return document.getSelection()?.isCollapsed === false;
}
