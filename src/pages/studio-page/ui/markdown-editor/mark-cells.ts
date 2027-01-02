import { isInside, type PlaceRange, toCorners } from "../table-controls/place-range";

/** 描いた表の、選んだセルに目印を付ける。ドラッグのあいだは、描き直さずに付け替える。 */
export function markCells(dom: HTMLElement, range: PlaceRange | undefined): void {
  const corners = range && toCorners(range);
  for (const cell of dom.querySelectorAll<HTMLTableCellElement>("th, td")) {
    const place = { column: cell.cellIndex, row: cell.closest("tr")?.rowIndex ?? -1 };
    cell.toggleAttribute("data-in-range", corners !== undefined && isInside(corners, place));
  }
}
