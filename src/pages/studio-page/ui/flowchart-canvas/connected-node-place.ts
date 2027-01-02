import type { FlowPoint } from "../../../../entities/flowchart";
import type { PlaceSize } from "../diagram-canvas/free-place";
import { containsPoint, toArea, type CanvasBox } from "./flow-connection-target";

/** 引き始めた箱の、すぐそばで離したとみなす幅。つなぐ点を押し間違えただけで、箱を足さない。 */
const nearSourceMargin = 24;

type ConnectedNodePlace = {
  /** 箱が入るグループの枠の、キャンバスでの ID。 */
  readonly groupAnchorId: string | undefined;
  readonly position: FlowPoint;
};

/**
 * 線を空いた所で離したときに、足す箱の場所。ほかの箱の上や、引き始めたもののすぐそばなら undefined。
 * グループの枠の中なら、一番内側のグループに入れる。
 */
export function findConnectedNodePlace(
  nodes: Iterable<CanvasBox>,
  point: FlowPoint,
  from: CanvasBox,
  size: PlaceSize,
): ConnectedNodePlace | undefined {
  const around = [...nodes].filter((node) => containsPoint(node, point));
  if (around.some(({ type }) => type === "flow-node")) return undefined;
  const source = toRect(from);
  const away = {
    x: toSignedDistance(point.x, source.x, source.width),
    y: toSignedDistance(point.y, source.y, source.height),
  };
  if (Math.max(Math.abs(away.x), Math.abs(away.y)) < nearSourceMargin) return undefined;

  return {
    groupAnchorId: around
      .filter(({ type }) => type === "flow-group-anchor")
      .toSorted((left, right) => toArea(left) - toArea(right))[0]?.id,
    position: toPosition(point, away, size),
  };
}

/** 引いていた線の先が、箱の手前の辺の真ん中に来る位置（左上）。引き始めた箱には重ならない。 */
function toPosition(point: FlowPoint, away: FlowPoint, { height, width }: PlaceSize): FlowPoint {
  const isSideways = Math.abs(away.x) >= Math.abs(away.y);
  const x = isSideways ? toNearEdge(point.x, away.x, width) : point.x - width / 2;
  const y = isSideways ? point.y - height / 2 : toNearEdge(point.y, away.y, height);
  return { x: Math.round(x), y: Math.round(y) };
}

function toNearEdge(point: number, away: number, length: number): number {
  return away < 0 ? point - length : point;
}

/** 範囲からの離れ具合。手前なら負、先なら正、範囲の中なら0。 */
function toSignedDistance(value: number, start: number, length: number): number {
  if (value < start) return value - start;
  return Math.max(0, value - (start + length));
}

function toRect({ measured, position }: CanvasBox) {
  return { ...position, height: measured?.height ?? 0, width: measured?.width ?? 0 };
}
