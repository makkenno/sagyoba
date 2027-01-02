import { isSamePlace, type PlaceRange } from "./place-range";
import type { TablePlace } from "./table-layout";

type CellDrag = {
  readonly anchor: TablePlace;
  /** マウスに、いちばん近いセル。 */
  readonly findPlace: (event: MouseEvent) => TablePlace | undefined;
  /** あれば、ほかのセルに移らなくても、ここまでを選ぶ。 */
  readonly head: TablePlace | undefined;
  /** 離したとき。 */
  readonly onSelect: (range: PlaceRange) => void;
  /** 選ぶ範囲が変わるたび。 */
  readonly onShow: (range: PlaceRange) => void;
  /** 選んでいるあいだ、data-selecting を付ける所。 */
  readonly root: HTMLElement;
};

/** マウスを離すまでのあいだ、別のセルに移ったら、そこまでのセルを選ぶ。 */
export function followCellDrag({
  anchor,
  findPlace,
  head: first,
  onSelect,
  onShow,
  root,
}: CellDrag): void {
  const stop = new AbortController();
  let head: TablePlace | undefined;
  const show = (next: TablePlace) => {
    // セルの中の文は選ばず、セルだけを選ぶ。
    root.dataset.selecting = "true";
    document.getSelection()?.removeAllRanges();
    if (head !== undefined && isSamePlace(head, next)) return;
    head = next;
    onShow({ anchor, head });
  };
  const move = (event: MouseEvent) => {
    const next = findPlace(event);
    if (next !== undefined && (head !== undefined || !isSamePlace(next, anchor))) show(next);
  };
  const release = () => {
    stop.abort();
    delete root.dataset.selecting;
    if (head !== undefined) onSelect({ anchor, head });
  };
  const { signal } = stop;
  window.addEventListener("mousemove", move, { signal });
  window.addEventListener("mouseup", release, { signal });
  window.addEventListener("dragend", release, { signal });
  if (first !== undefined) show(first);
}
