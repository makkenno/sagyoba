import { Position } from "@xyflow/react";
import { resolveEdgeEndpoint, type FlowchartDiagram } from "../../../../entities/flowchart";
import { toPointOnCurve, type Curve } from "./flow-edge-curve";
import { toDetourRoute, toDetourWaypoint } from "./flow-edge-detour";
import {
  toBoxCenter,
  toOutlinePoint,
  type FlowEdgeBox,
  type FlowEdgeOutlineEnd,
  type FlowEdgeRoute,
} from "./flow-edge-outline";
import { toCanvasNodeIdFromFlowchartEndpoint } from "./flow-group-anchor-id";
import type { FlowPoint } from "./flow-node-geometry";

type EdgeEnds = {
  readonly id: string;
  readonly source: string;
  readonly target: string;
};

/** 同じ2つの要素の間にある線どうしの間隔。ラベルが重ならないように広めにとる。 */
const parallelEdgeSpacing = 36;
const selfLoopSize = 36;
/** 線の端の向きを保つ長さ。両端の距離に対する割合で、大きいほど深く曲がる。 */
const curveReach = 0.4;

/**
 * 2つの要素の中心を結ぶ線が、それぞれの外形と交わる点に線の端を置く（React Flow の floating edges と同じ考え方）。
 * 決まった辺の点に固定しないので、相手がどこにあっても近い側からつながり、回り込みや交差が起きにくい。
 * `offset` は中心を結ぶ線から垂直にずらす量で、同じ2つの要素の間の線を並べて引くために使う。
 * `obstacles` はほかのノードで、まっすぐ引くとその上を通るときは、近い側へよけて引く。
 */
export function toFloatingEdgeRoute(
  source: FlowEdgeBox,
  target: FlowEdgeBox,
  offset = 0,
  obstacles: readonly FlowEdgeBox[] = [],
): FlowEdgeRoute {
  if (isSameBox(source, target)) {
    return toSelfLoopRoute(source);
  }

  const sourceCenter = toBoxCenter(source);
  const targetCenter = toBoxCenter(target);
  const normal = toUnitNormal(sourceCenter, targetCenter);
  const sourceEnd = toOutlinePoint(source, targetCenter, normal, offset);
  const targetEnd = toOutlinePoint(target, sourceCenter, normal, offset);
  const waypoint = toDetourWaypoint(sourceEnd, targetEnd, obstacles);

  return waypoint === undefined
    ? toCurvedRoute(sourceEnd, targetEnd)
    : toDetourRoute(source, target, waypoint, normal, offset);
}

/** 両端の向きをなめらかにつなぐ1本の曲線。 */
function toCurvedRoute(source: FlowEdgeOutlineEnd, target: FlowEdgeOutlineEnd): FlowEdgeRoute {
  const reach = Math.hypot(target.x - source.x, target.y - source.y) * curveReach;
  const curve: Curve = [source, toReachPoint(source, reach), toReachPoint(target, reach), target];
  const [start, first, second, end] = curve.map(({ x, y }) => `${x} ${y}`);

  return {
    labelPoint: toPointOnCurve(curve, 0.5),
    path: `M ${start} C ${first}, ${second}, ${end}`,
    source,
    target,
  };
}

function toReachPoint({ direction, x, y }: FlowEdgeOutlineEnd, reach: number): FlowPoint {
  return { x: x + direction.x * reach, y: y + direction.y * reach };
}

/**
 * 同じ2つの要素の間にある線に、重ならないためのずらし量を割り当てる。
 * 向きをそろえて数えるので、行きと戻りの線は中心線の両側に分かれる。1本だけなら 0 にする。
 */
export function toParallelEdgeOffsets(edges: readonly EdgeEnds[]): ReadonlyMap<string, number> {
  const edgesByPair = new Map<string, EdgeEnds[]>();

  for (const edge of edges) {
    if (edge.source !== edge.target) {
      const key = toPairKey(edge);
      edgesByPair.set(key, [...(edgesByPair.get(key) ?? []), edge]);
    }
  }

  const offsets = new Map<string, number>();

  for (const pairEdges of edgesByPair.values()) {
    for (const [index, edge] of pairEdges.entries()) {
      const centeredIndex = index - (pairEdges.length - 1) / 2;
      const direction = edge.source < edge.target ? 1 : -1;
      offsets.set(edge.id, centeredIndex * parallelEdgeSpacing * direction);
    }
  }

  return offsets;
}

/** 図のすべての線（ノードとグループのどちらの端も含む）について、並べて引くためのずらし量を求める。 */
export function toDiagramParallelEdgeOffsets(
  diagram: FlowchartDiagram,
): ReadonlyMap<string, number> {
  return toParallelEdgeOffsets(
    diagram.edges
      .toSorted((left, right) => left.order - right.order)
      .map((edge) => ({
        id: edge.id,
        source: toCanvasNodeIdFromFlowchartEndpoint(resolveEdgeEndpoint(edge, "from")),
        target: toCanvasNodeIdFromFlowchartEndpoint(resolveEdgeEndpoint(edge, "to")),
      })),
  );
}

function toPairKey(edge: EdgeEnds): string {
  return edge.source < edge.target
    ? `${edge.source}\n${edge.target}`
    : `${edge.target}\n${edge.source}`;
}

function isSameBox(source: FlowEdgeBox, target: FlowEdgeBox): boolean {
  return (
    source.x === target.x &&
    source.y === target.y &&
    source.width === target.width &&
    source.height === target.height
  );
}

/** 中心を結ぶ線に垂直な単位ベクトル。向きはどちらの端から見ても同じになるよう、線の向きから決める。 */
function toUnitNormal(from: FlowPoint, to: FlowPoint): FlowPoint {
  const deltaX = to.x - from.x;
  const deltaY = to.y - from.y;
  const length = Math.hypot(deltaX, deltaY);

  return length === 0 ? { x: 0, y: 0 } : { x: -deltaY / length, y: deltaX / length };
}
/** 自分自身への線。右上の角をまたぐ輪にして、上の辺から出て右の辺に戻る。 */
function toSelfLoopRoute(box: FlowEdgeBox): FlowEdgeRoute {
  const right = box.x + box.width;
  const source = {
    position: Position.Top,
    x: right - Math.min(box.width / 4, selfLoopSize),
    y: box.y,
  };
  const target = {
    position: Position.Right,
    x: right,
    y: box.y + Math.min(box.height / 4, selfLoopSize),
  };
  const apex = { x: right + selfLoopSize, y: box.y - selfLoopSize };
  const path = [
    `M ${source.x} ${source.y}`,
    `C ${source.x} ${apex.y}, ${apex.x} ${apex.y}, ${apex.x} ${(apex.y + target.y) / 2}`,
    `S ${apex.x} ${target.y}, ${target.x} ${target.y}`,
  ].join(" ");

  return {
    labelPoint: { x: apex.x - selfLoopSize / 4, y: apex.y - selfLoopSize / 4 },
    path,
    source,
    target,
  };
}
