import type { KeyboardEvent } from "react";

export type ArrowMove = "down" | "left" | "right" | "up";

const arrowMoves: Readonly<Partial<Record<string, ArrowMove>>> = {
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
};

/** セルを書く欄の、文の端で押した矢印キーの向き。欄の中でカーソルが動くだけなら undefined。 */
export function findArrowMove(event: KeyboardEvent<HTMLTextAreaElement>): ArrowMove | undefined {
  const { altKey, ctrlKey, currentTarget, key, metaKey, shiftKey } = event;
  const move = arrowMoves[key];
  if (move === undefined || altKey || ctrlKey || metaKey || shiftKey) return undefined;
  return isAtEdge(currentTarget, move) ? move : undefined;
}

function isAtEdge(input: HTMLTextAreaElement, move: ArrowMove): boolean {
  const { selectionEnd, selectionStart, value } = input;
  if (selectionStart !== selectionEnd) return false;
  // 1行だけなら、上下のキーは、行の途中からでもセルを移る。
  if ((move === "down" || move === "up") && !isWrapped(input)) return true;
  return selectionStart === (move === "left" || move === "up" ? 0 : value.length);
}

function isWrapped(input: HTMLTextAreaElement): boolean {
  const lineHeight = Number(getComputedStyle(input).lineHeight.replace("px", ""));
  return input.clientHeight > lineHeight * 1.5;
}
