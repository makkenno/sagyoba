import { type FocusedCell, readCell } from "./use-cell-focus";

type Point = Pick<MouseEvent, "clientX" | "clientY" | "target">;

/** マウスに、いちばん近いセル。表の外まで動かしたときは、端のセル。 */
export function findNearestCell(
  grid: HTMLElement,
  { clientX, clientY, target }: Point,
): FocusedCell | undefined {
  const isOver = target instanceof Element && grid.contains(target);
  const over = isOver ? readCell(target) : undefined;
  if (over !== undefined) return over;
  const row = findNearest(grid.querySelectorAll(".table-row"), ({ bottom, top }) =>
    Math.max(top - clientY, 0, clientY - bottom),
  );
  const cell =
    row &&
    findNearest(row.querySelectorAll(".table-cell"), ({ left, right }) =>
      Math.max(left - clientX, 0, clientX - right),
    );
  return cell && readCell(cell);
}

function findNearest(
  elements: Iterable<Element>,
  measure: (box: DOMRect) => number,
): Element | undefined {
  let nearest: Element | undefined;
  let shortest = Infinity;
  for (const element of elements) {
    const distance = measure(element.getBoundingClientRect());
    if (distance < shortest) {
      nearest = element;
      shortest = distance;
    }
  }
  return nearest;
}
