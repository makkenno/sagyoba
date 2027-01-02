import { useLayoutEffect } from "react";
import { markCells } from "./mark-cells";
import type { PlaceRange } from "../table-controls/place-range";

/** まとめて選んだセルに目印を付け、選び終わりのセルを見える所に保つ。 */
export function useMarkedCells(dom: HTMLElement, range: PlaceRange | undefined): void {
  // 表を描き直すと、セルが入れ替わることがあるので、描くたびに付け直す。
  useLayoutEffect(() => {
    markCells(dom, range);
  });

  const { column, row } = range?.head ?? {};
  useLayoutEffect(() => {
    if (row === undefined || column === undefined) return;
    const cell = dom.querySelectorAll("tr")[row]?.cells[column];
    cell?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [column, dom, row]);
}
