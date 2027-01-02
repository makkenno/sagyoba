import { EditorView } from "@codemirror/view";
import { showElement } from "../requested-line/use-requested-line";
import { findTable, readRows } from "./find-table";

/** 遠くの行は、スクロールしてから描かれる。図や表は、その後に高さが決まる。落ち着くまで待つ描画の回数。 */
const settledFrames = 4;
const maxFrames = 60;

/** ノートの行（1から）を画面に入れて、少しのあいだ色を付ける。途中でやめる関数を返す。 */
export function showNoteLine(view: EditorView, lineNumber: number): () => void {
  const { doc } = view.state;
  const { from } = doc.line(Math.min(lineNumber, doc.lines));
  let frame = 0;
  let count = 0;
  let stillCount = 0;
  let lastTop: number | undefined;
  const wait = () => {
    const element = findLineElement(view, from);
    const top = element?.getBoundingClientRect().top;
    stillCount = top !== undefined && top === lastTop ? stillCount + 1 : 0;
    lastTop = top;
    count += 1;
    if (element !== undefined && (stillCount >= settledFrames || count >= maxFrames)) {
      showElement(element);
    } else if (count < maxFrames) frame = requestAnimationFrame(wait);
  };
  view.dispatch({ effects: EditorView.scrollIntoView(from, { y: "center" }) });
  frame = requestAnimationFrame(wait);
  return () => {
    cancelAnimationFrame(frame);
  };
}

/** その行を描いている要素。表なら、その行の tr。図などは、元の文の全部を1つの要素で描いている。 */
function findLineElement(view: EditorView, position: number): HTMLElement | undefined {
  const block = [...view.contentDOM.children].find((child): child is HTMLElement => {
    if (!(child instanceof HTMLElement)) return false;
    const { from, to } = view.lineBlockAt(view.posAtDOM(child));
    return from <= position && position <= to;
  });
  return (block && findTableRow(view, block, position)) ?? block;
}

function findTableRow(
  view: EditorView,
  block: HTMLElement,
  position: number,
): HTMLElement | undefined {
  const table = findTable(view.state, position);
  if (table === undefined) return undefined;
  const { to } = view.state.doc.lineAt(position);
  // 引用の中の表では、行の始まりが、表の行の始まりより前になる。
  const index = readRows(view.state, table).findIndex(
    (row) => position <= row.to && row.from <= to,
  );
  return block.querySelector("table")?.rows[index];
}
