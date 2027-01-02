import type { PlaceRange } from "./rendered-blocks";

/** 選んだ範囲の、端の行と列。 */
export function toCorners({ anchor, head }: PlaceRange) {
  return {
    bottom: Math.max(anchor.row, head.row),
    left: Math.min(anchor.column, head.column),
    right: Math.max(anchor.column, head.column),
    top: Math.min(anchor.row, head.row),
  };
}

/** 描いた表の、選んだセルに目印を付ける。ドラッグのあいだは、描き直さずに付け替える。 */
export function markCells(dom: HTMLElement, range: PlaceRange | undefined): void {
  const corners = range && toCorners(range);
  for (const cell of dom.querySelectorAll<HTMLTableCellElement>("th, td")) {
    const row = cell.closest("tr")?.rowIndex ?? -1;
    cell.toggleAttribute(
      "data-in-range",
      corners !== undefined && isInside(corners, row, cell.cellIndex),
    );
  }
}

function isInside(
  { bottom, left, right, top }: ReturnType<typeof toCorners>,
  row: number,
  column: number,
): boolean {
  return top <= row && row <= bottom && left <= column && column <= right;
}
