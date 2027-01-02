import type { CellPlace } from "./edited-cell";

/** 押したセル。枠線や余白を押したときは、いちばん近いセル。リンクやボタンを押したときは、書き始めない。 */
export function findPressedCell(event: MouseEvent, dom: HTMLElement): CellPlace | undefined {
  const { target } = event;
  if (!(target instanceof Element) || target.closest("a, button, textarea") !== null) {
    return undefined;
  }
  const pressed = target.closest("th, td");
  if (pressed instanceof HTMLTableCellElement) {
    return toPlace(pressed, readPressedOffset(event, pressed));
  }
  return findNearestPlace(event, dom);
}

function toPlace(cell: HTMLTableCellElement, offset?: number): CellPlace | undefined {
  const row = cell.closest("tr");
  return row === null ? undefined : { column: cell.cellIndex, offset, row: row.rowIndex };
}

/** 画面のその点に、いちばん近いセル。 */
export function findNearestPlace(event: MouseEvent, dom: HTMLElement): CellPlace | undefined {
  const nearest = findNearestCell(event, dom);
  return nearest && toPlace(nearest);
}

function findNearestCell({ clientX, clientY }: MouseEvent, dom: HTMLElement) {
  let nearest: HTMLTableCellElement | undefined;
  let shortest = Infinity;
  for (const cell of dom.querySelectorAll<HTMLTableCellElement>("th, td")) {
    const { bottom, left, right, top } = cell.getBoundingClientRect();
    const x = Math.max(left - clientX, 0, clientX - right);
    const y = Math.max(top - clientY, 0, clientY - bottom);
    const distance = Math.hypot(x, y);
    if (distance < shortest) {
      nearest = cell;
      shortest = distance;
    }
  }
  return nearest;
}

/** 記号のないセルなら、押した文字の所から書ける。 */
function readPressedOffset({ clientX, clientY }: MouseEvent, cell: Element): number | undefined {
  // 古い Safari にはない。
  if (!("caretPositionFromPoint" in document)) return undefined;
  const caret = document.caretPositionFromPoint(clientX, clientY);
  return isPlain(cell) && caret?.offsetNode === cell.firstChild ? caret.offset : undefined;
}

function isPlain(cell: Element): boolean {
  return cell.childNodes.length === 1 && cell.firstChild instanceof Text;
}

/** ドラッグで選んだ文の、始まりと終わり。 */
export type DraggedCells = {
  readonly end: CellPlace;
  readonly start: CellPlace;
  /** 選んだ文。 */
  readonly text: string;
};

/** 表の中だけでドラッグして選んだ所。選んでいなければ undefined。 */
export function findDraggedCells(dom: HTMLElement): DraggedCells | undefined {
  const selection = document.getSelection();
  if (selection === null || selection.isCollapsed || selection.rangeCount === 0) return undefined;
  const range = selection.getRangeAt(0);
  const start = toDraggedPlace(dom, range.startContainer, range.startOffset);
  const end = toDraggedPlace(dom, range.endContainer, range.endOffset);
  return start && end && { end, start, text: selection.toString() };
}

function toDraggedPlace(dom: HTMLElement, node: Node, offset: number): CellPlace | undefined {
  const element = node instanceof Element ? node : node.parentElement;
  const cell = element?.closest("th, td");
  if (!(cell instanceof HTMLTableCellElement) || !dom.contains(cell)) return undefined;
  return toPlace(cell, isPlain(cell) && node === cell.firstChild ? offset : undefined);
}
