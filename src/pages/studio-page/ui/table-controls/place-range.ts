import type { TablePlace } from "./table-layout";

/** まとめて選んだセルの、選び始めと、選び終わり。 */
export type PlaceRange = { readonly anchor: TablePlace; readonly head: TablePlace };

/** 選んだ範囲の、端の行と列。 */
export type Corners = Readonly<Record<"bottom" | "left" | "right" | "top", number>>;

export function toCorners({ anchor, head }: PlaceRange): Corners {
  return {
    bottom: Math.max(anchor.row, head.row),
    left: Math.min(anchor.column, head.column),
    right: Math.max(anchor.column, head.column),
    top: Math.min(anchor.row, head.row),
  };
}

export function isInside(
  { bottom, left, right, top }: Corners,
  { column, row }: TablePlace,
): boolean {
  return top <= row && row <= bottom && left <= column && column <= right;
}

export function isSamePlace(one: TablePlace, other: TablePlace): boolean {
  return one.row === other.row && one.column === other.column;
}
