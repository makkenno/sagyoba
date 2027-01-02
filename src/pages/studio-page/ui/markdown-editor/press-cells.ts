import type { EditorView } from "@codemirror/view";
import { isSamePlace, readCellRange, selectCellRange } from "./cell-range";
import { type CellPlace, editCell, readEditedPlace } from "./edited-cell";
import { findTable } from "./find-table";
import { markCells } from "./mark-cells";
import { findDraggedCells, findNearestPlace, findPressedCell } from "./pressed-cell";
import type { PlaceRange } from "./rendered-blocks";
import { selectCells } from "./select-cells";

/** セルを押すと書き始め、別のセルまでドラッグするか、Shift を押しながら押すと、まとめて選ぶ。 */
export function listenToCells(view: EditorView, dom: HTMLElement): void {
  let wasSelecting = false;
  dom.addEventListener("mousedown", (event) => {
    wasSelecting = false;
    const pressed = findStart(event, dom);
    if (pressed === undefined) return;
    const shown = findShownStart(view, dom);
    const isStretching = event.shiftKey && shown !== undefined && !isSamePlace(shown, pressed);
    // 書いている欄の文を、ブラウザが選び直さないようにする。
    if (isStretching) event.preventDefault();
    // 選んだセルの文が残っていると、次のドラッグが、文を運ぶ操作になる。
    else if (readCellRange(view.state) !== undefined) document.getSelection()?.removeAllRanges();
    const select = (range: PlaceRange) => {
      wasSelecting = true;
      if (dom.isConnected) selectCellRange(view, view.posAtDOM(dom), range);
    };
    if (isStretching) followDrag(dom, { anchor: shown, head: pressed }, select);
    else followDrag(dom, { anchor: pressed }, select);
  });
  dom.addEventListener("click", (event) => {
    // まとめて選んだ後にも click が届くが、セルは書き始めない。
    if (wasSelecting) return;
    const dragged = findDraggedCells(dom);
    const place = findPressedCell(event, dom);
    if (dragged !== undefined) selectCells(view, view.posAtDOM(dom), dragged);
    else if (place !== undefined) editCell(view, view.posAtDOM(dom), place);
  });
}

/** 離すまでのあいだ、別のセルに移ったら、そこまでを選ぶ。head があれば、移らなくても、そこまでを選ぶ。 */
function followDrag(
  dom: HTMLElement,
  { anchor, head: first }: Pick<PlaceRange, "anchor"> & Partial<PlaceRange>,
  onSelect: (range: PlaceRange) => void,
): void {
  const stop = new AbortController();
  let head = first;
  const show = () => {
    if (head === undefined) return;
    // セルの中の文は選ばず、セルだけを選ぶ。
    dom.dataset.selecting = "true";
    document.getSelection()?.removeAllRanges();
    markCells(dom, { anchor, head });
  };
  const move = (event: MouseEvent) => {
    const next = findNearestPlace(event, dom);
    if (next === undefined || (head === undefined && isSamePlace(next, anchor))) return;
    head = next;
    show();
  };
  const release = () => {
    stop.abort();
    delete dom.dataset.selecting;
    if (head !== undefined) onSelect({ anchor, head });
  };
  const { signal } = stop;
  window.addEventListener("mousemove", move, { signal });
  window.addEventListener("mouseup", release, { signal });
  window.addEventListener("dragend", release, { signal });
  show();
}

/** 押したセル。リンクやボタンは、そのまま押せるようにする。 */
function findStart({ button, target }: MouseEvent, dom: HTMLElement): CellPlace | undefined {
  if (button !== 0 || !(target instanceof Element)) return undefined;
  const cell = target.closest("a, button") === null ? target.closest("th, td") : undefined;
  return cell instanceof HTMLTableCellElement && dom.contains(cell)
    ? { column: cell.cellIndex, row: cell.closest("tr")?.rowIndex ?? 0 }
    : undefined;
}

/** この表で、選び始めたセルか、書いているセル。 */
function findShownStart(view: EditorView, dom: HTMLElement): CellPlace | undefined {
  const { state } = view;
  const range = readCellRange(state);
  const edited = readEditedPlace(state);
  const shown = range ?? edited;
  const table = findTable(state, view.posAtDOM(dom));
  if (shown === undefined || shown.table.from !== table?.from) return undefined;
  return range?.anchor ?? (edited && { column: edited.column, row: edited.row });
}
