import type { Edge, Node, ReactFlowInstance } from "@xyflow/react";
import { useRef, type RefObject } from "react";
import type { TextDiagramPosition } from "../../../../entities/flowchart";
import { canvasPadding } from "./canvas-fit";
import { findFreePlace, type PlaceRect, type PlaceSize } from "./free-place";

/** 足した箱がキャンバスに出るまで、場所を取っておく時間。 */
const reservationMs = 1_000;
/** 道具箱とのあいだに空ける幅（px）。 */
const toolbarGap = 8;

type Reservation = { readonly at: number; readonly rect: PlaceRect };

/** 追加のボタンで足す箱の場所（左上）を決める。isFrame は、グループなどの枠のノードを見分ける。 */
export function useNewBoxPlace<TNode extends Node, TEdge extends Edge>(
  instance: ReactFlowInstance<TNode, TEdge> | undefined,
  canvasRef: RefObject<HTMLElement | null>,
  isFrame: (node: TNode) => boolean = () => false,
) {
  // 続けて速く押すと、前に足した箱がまだキャンバスにない。決めたばかりの場所も避ける。
  const reservationsRef = useRef<readonly Reservation[]>([]);

  return (size: PlaceSize): TextDiagramPosition | undefined => {
    const canvas = canvasRef.current;
    if (instance === undefined || canvas === null) return undefined;
    const now = Date.now();
    const reservations = reservationsRef.current.filter(({ at }) => now - at < reservationMs);
    const nodes = instance.getNodes();
    const area = toVisibleArea(instance, canvas);
    const position = choosePlace({
      area,
      boxes: [
        ...nodes.filter((node) => !isFrame(node)).map((node) => toRect(node, size)),
        ...reservations.map(({ rect }) => rect),
      ],
      frames: nodes.filter((node) => isFrame(node)).map((node) => toRect(node, size)),
      size,
    });
    const rect = { ...position, ...size };
    reservationsRef.current = [...reservations, { at: now, rect }];
    bringIntoView(instance, rect, area);
    return position;
  };
}

/**
 * 見えている範囲の真ん中に近い空きを選ぶ。枠の外になければ、枠の中の空きを使う。
 * 見えている範囲に空きがなければ、外のいちばん近い空きを使う。
 */
function choosePlace(input: {
  readonly area: PlaceRect;
  readonly boxes: readonly PlaceRect[];
  readonly frames: readonly PlaceRect[];
  readonly size: PlaceSize;
}): TextDiagramPosition {
  const { area, size } = input;
  const start = {
    x: Math.round(area.x + (area.width - size.width) / 2),
    y: Math.round(area.y + (area.height - size.height) / 2),
  };
  return (
    findFreePlace({ ...input, start }) ??
    findFreePlace({ ...input, allowInsideFrames: true, start }) ??
    findFreePlace({ ...input, area: undefined, start }) ??
    start
  );
}

/** もう場所の決まっている箱を、見えている範囲に入れる。 */
export function bringIntoCanvas<TNode extends Node, TEdge extends Edge>(
  instance: ReactFlowInstance<TNode, TEdge>,
  canvas: HTMLElement,
  rect: PlaceRect,
): void {
  bringIntoView(instance, rect, toVisibleArea(instance, canvas));
}

/** 箱が見えている範囲からはみ出すときだけ、拡大率を変えずに、全部が見える所まで動かす。 */
function bringIntoView<TNode extends Node, TEdge extends Edge>(
  instance: ReactFlowInstance<TNode, TEdge>,
  rect: PlaceRect,
  area: PlaceRect,
): void {
  const dx = toOverflow(rect.x, rect.width, area.x, area.width);
  const dy = toOverflow(rect.y, rect.height, area.y, area.height);
  if (dx === 0 && dy === 0) return;
  const { x, y, zoom } = instance.getViewport();
  void instance.setViewport({ x: x - dx * zoom, y: y - dy * zoom, zoom }, { duration: 200 });
}

/** 範囲からはみ出した長さ。手前なら負、先なら正。範囲より大きい箱は、手前の端をそろえる。 */
function toOverflow(start: number, length: number, areaStart: number, areaLength: number): number {
  if (start < areaStart || length > areaLength) return start - areaStart;
  return Math.max(0, start + length - (areaStart + areaLength));
}

/** 端の余白と、重ねて置いた道具箱を除いた、見えている範囲。 */
function toVisibleArea<TNode extends Node, TEdge extends Edge>(
  instance: ReactFlowInstance<TNode, TEdge>,
  canvas: HTMLElement,
): PlaceRect {
  const bounds = canvas.getBoundingClientRect();
  const options = { snapToGrid: false };
  const topLeft = instance.screenToFlowPosition(
    { x: bounds.left + canvasPadding.left, y: bounds.top + canvasPadding.top },
    options,
  );
  const bottomRight = instance.screenToFlowPosition(
    { x: bounds.right - canvasPadding.right, y: bounds.bottom - toBottomPadding(canvas, bounds) },
    options,
  );
  return {
    height: bottomRight.y - topLeft.y,
    width: bottomRight.x - topLeft.x,
    x: topLeft.x,
    y: topLeft.y,
  };
}

/** 下に空ける高さ。道具箱のボタンが折り返して高くなったときは、その分も空ける。 */
function toBottomPadding(canvas: HTMLElement, bounds: DOMRect): number {
  const toolbar = canvas.querySelector(".canvas-toolbar")?.getBoundingClientRect();
  if (toolbar === undefined) return canvasPadding.bottom;
  return Math.max(canvasPadding.bottom, bounds.bottom - toolbar.top + toolbarGap);
}

/** まだ測っていない箱は、これから足す箱と同じ大きさとみなす。 */
function toRect({ measured, position }: Node, fallback: PlaceSize): PlaceRect {
  return {
    height: measured?.height ?? fallback.height,
    width: measured?.width ?? fallback.width,
    x: position.x,
    y: position.y,
  };
}
