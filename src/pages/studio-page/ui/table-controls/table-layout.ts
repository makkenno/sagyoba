/** 表の中の1つのセル。行は、見出しを 0 から数える。 */
export type TablePlace = { readonly column: number; readonly row: number };

/** 「＋」と「⋮⋮」を置くための、表と1つのセルの場所。root の左上から測る。 */
export type TableLayout = TablePlace & {
  readonly cell: Box;
  readonly isLastColumn: boolean;
  readonly isLastRow: boolean;
  readonly table: Box;
};

type Box = {
  readonly height: number;
  readonly left: number;
  readonly top: number;
  readonly width: number;
};

function readRowBoxes(root: HTMLElement): readonly DOMRect[] {
  return [...root.querySelectorAll("tr")].map((row) => row.getBoundingClientRect());
}

/** 見出しの行のセルで、列の場所を見る。 */
function readColumnBoxes(root: HTMLElement): readonly DOMRect[] {
  const cells = root.querySelector("tr")?.cells ?? [];
  return [...cells].map((cell) => cell.getBoundingClientRect());
}

/** place のセルの場所。表が変わって、そのセルがなければ undefined。 */
export function readLayout(
  root: HTMLElement,
  { column, row }: TablePlace,
): TableLayout | undefined {
  const rows = readRowBoxes(root);
  const columns = readColumnBoxes(root);
  const [rowBox, columnBox] = [rows[row], columns[column]];
  const [first, last] = [rows.at(0), rows.at(-1)];
  const table = root.querySelector("table");
  if (table === null || first === undefined || last === undefined) return undefined;
  if (rowBox === undefined || columnBox === undefined) return undefined;
  const origin = root.getBoundingClientRect();
  const shown = table.getBoundingClientRect();
  // 横に長い表は、見えている所だけで測る。
  const clamp = (x: number) => Math.min(Math.max(x, shown.left), shown.right);
  const toBox = (x: DOMRect, top: number, bottom: number): Box => ({
    height: bottom - top,
    left: clamp(x.left) - origin.left,
    top: top - origin.top,
    width: clamp(x.right) - clamp(x.left),
  });
  return {
    cell: toBox(columnBox, rowBox.top, rowBox.bottom),
    column,
    isLastColumn: column === columns.length - 1,
    isLastRow: row === rows.length - 1,
    row,
    table: toBox(first, first.top, last.bottom),
  };
}

/** 画面のその点に、いちばん近いセル。 */
export function findNearestPlace(root: HTMLElement, x: number, y: number): TablePlace {
  const row = findNearest(readRowBoxes(root), ({ bottom, top }) =>
    Math.max(top - y, 0, y - bottom),
  );
  const column = findNearest(readColumnBoxes(root), ({ left, right }) =>
    Math.max(left - x, 0, x - right),
  );
  return { column, row };
}

function findNearest(boxes: readonly DOMRect[], measure: (box: DOMRect) => number): number {
  const distances = boxes.map((box) => measure(box));
  return Math.max(0, distances.indexOf(Math.min(...distances)));
}
