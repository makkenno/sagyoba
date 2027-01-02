import type { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { followCellDrag } from "../table-controls/follow-cell-drag";
import { isSamePlace, type PlaceRange } from "../table-controls/place-range";
import { readCellRange, selectCellRange } from "./cell-range";
import { type CellPlace, editCell, readEditedPlace } from "./edited-cell";
import { findTable } from "./find-table";
import { markCells } from "./mark-cells";
import { findDraggedCells, findNearestPlace, findPressedCell } from "./pressed-cell";
import { selectCells } from "./select-cells";

/** セルを押すと書き始め、別のセルまでドラッグするか、Shift を押しながら押すと、まとめて選ぶ。 */
export function listenToCells(view: EditorView, dom: HTMLElement): void {
  let wasSelecting = false;
  dom.addEventListener("mousedown", (event) => {
    wasSelecting = false;
    const pressed = findStart(event, dom);
    if (pressed === undefined) return;
    const start = event.shiftKey ? findShownStart(view, dom, pressed) : undefined;
    // 書いている欄の文を、ブラウザが選び直さないようにする。
    if (start !== undefined) event.preventDefault();
    // 選んだセルの文が残っていると、次のドラッグが、文を運ぶ操作になる。
    else if (readCellRange(view.state) !== undefined) document.getSelection()?.removeAllRanges();
    followCellDrag({
      anchor: start ?? pressed,
      findPlace: (moved) => findNearestPlace(moved, dom),
      head: start && pressed,
      onSelect: (range) => {
        wasSelecting = true;
        selectShown(view, dom, range);
      },
      onShow: (range) => {
        markCells(dom, range);
      },
      root: dom,
    });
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

/** ドラッグのあいだに消えた表では、選ばない。 */
function selectShown(view: EditorView, dom: HTMLElement, range: PlaceRange): void {
  if (dom.isConnected) selectCellRange(view, view.posAtDOM(dom), range);
}

/** 押したセル。リンクやボタンは、そのまま押せるようにする。 */
function findStart({ button, target }: MouseEvent, dom: HTMLElement): CellPlace | undefined {
  if (button !== 0 || !(target instanceof Element)) return undefined;
  const cell = target.closest("a, button") === null ? target.closest("th, td") : undefined;
  return cell instanceof HTMLTableCellElement && dom.contains(cell)
    ? { column: cell.cellIndex, row: cell.closest("tr")?.rowIndex ?? 0 }
    : undefined;
}

/** この表で、選び始めたセルか、書いているセル。pressed と同じなら undefined。 */
function findShownStart(
  view: EditorView,
  dom: HTMLElement,
  pressed: CellPlace,
): CellPlace | undefined {
  const shown = readShownStart(view.state);
  const isHere = shown?.table.from === findTable(view.state, view.posAtDOM(dom))?.from;
  return shown === undefined || !isHere || isSamePlace(shown.place, pressed)
    ? undefined
    : shown.place;
}

function readShownStart(state: EditorState) {
  const range = readCellRange(state);
  if (range !== undefined) return { place: range.anchor, table: range.table };
  const edited = readEditedPlace(state);
  return edited && { place: { column: edited.column, row: edited.row }, table: edited.table };
}
