import { toBoxCenter, toFacingPosition, toOutlinePoint } from "./flow-edge-outline";
import type { FlowEdgeBox, FlowEdgeRoute } from "./flow-edge-outline";
import type { FlowPoint } from "./flow-node-geometry";

/**
 * 線とほかのノードのあいだに空ける幅。これより近づいた分だけよける。
 * 近づき始めは少しだけ曲がるので、ノードを動かしても線が急に飛ばない。
 */
const obstacleMargin = 20;
/** よける点を、線の端に寄せすぎないための範囲（線の長さに対する割合）。 */
const waypointRange = { max: 0.8, min: 0.2 };

export type DetourWaypoint = FlowPoint & {
  /** 元の線からよけた向き。 */
  readonly direction: FlowPoint;
};

/**
 * 線がほかのノードの上を通るとき、よけて通る点。通らないときは undefined。
 * ふさいでいるノードの角が線からどれだけ離れているかを測り、よける幅が小さい側を選ぶ。
 */
export function toDetourWaypoint(
  source: FlowPoint,
  target: FlowPoint,
  obstacles: readonly FlowEdgeBox[],
): DetourWaypoint | undefined {
  const blocking = obstacles.filter((box) => segmentHitsBox(source, target, box));

  if (blocking.length === 0) {
    return undefined;
  }

  const length = Math.hypot(target.x - source.x, target.y - source.y);
  const along = { x: (target.x - source.x) / length, y: (target.y - source.y) / length };
  const normal = { x: -along.y, y: along.x };
  const corners = blocking.flatMap((box) => toBoxCorners(box));
  const sideDistances = corners.map((corner) => dot(subtract(corner, source), normal));
  const positiveDetour = Math.max(0, Math.max(...sideDistances) + obstacleMargin);
  const negativeDetour = Math.min(0, Math.min(...sideDistances) - obstacleMargin);
  const detour = positiveDetour <= -negativeDetour ? positiveDetour : negativeDetour;

  if (detour === 0) {
    return undefined;
  }

  const center =
    blocking.reduce((sum, box) => sum + dot(subtract(toBoxCenter(box), source), along), 0) /
    blocking.length;
  const middle = Math.max(length * waypointRange.min, Math.min(length * waypointRange.max, center));
  const sign = Math.sign(detour);

  return {
    direction: { x: normal.x * sign, y: normal.y * sign },
    x: source.x + along.x * middle + normal.x * detour,
    y: source.y + along.y * middle + normal.y * detour,
  };
}
/** よける点を通る線。端は、よける点の方向にある外形の点に置き直す。 */
export function toDetourRoute(
  sourceBox: FlowEdgeBox,
  targetBox: FlowEdgeBox,
  waypoint: DetourWaypoint,
  normal: FlowPoint,
  offset: number,
): FlowEdgeRoute {
  const source = toOutlinePoint(sourceBox, waypoint, normal, offset);
  const target = toOutlinePoint(targetBox, waypoint, normal, offset);
  const length = Math.hypot(target.x - source.x, target.y - source.y);
  const along = { x: (target.x - source.x) / length, y: (target.y - source.y) / length };
  const firstLength = Math.hypot(waypoint.x - source.x, waypoint.y - source.y);
  const secondLength = Math.hypot(target.x - waypoint.x, target.y - waypoint.y);
  // 端では外形から外へ向かう向きに出入りし、よける点では元の線と平行に進む2つの曲線でつなぐ。
  const path = [
    `M ${source.x} ${source.y}`,
    `C ${toPointString(move(source, source.direction, firstLength / 3))},`,
    `${toPointString(move(waypoint, along, -firstLength / 3))},`,
    toPointString(waypoint),
    `C ${toPointString(move(waypoint, along, secondLength / 3))},`,
    `${toPointString(move(target, target.direction, secondLength / 3))},`,
    toPointString(target),
  ].join(" ");

  return {
    labelPoint: { x: waypoint.x, y: waypoint.y },
    labelSide: toFacingPosition(waypoint.direction.x, waypoint.direction.y),
    path,
    source,
    target,
  };
}

function move(point: FlowPoint, direction: FlowPoint, distance: number): FlowPoint {
  return { x: point.x + direction.x * distance, y: point.y + direction.y * distance };
}

function toPointString(point: FlowPoint): string {
  return `${point.x} ${point.y}`;
}

/** 線分が、少し広げた箱と交わるか（Liang–Barsky の線分の切り取り）。 */
function segmentHitsBox(start: FlowPoint, end: FlowPoint, box: FlowEdgeBox): boolean {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const checks = [
    [-deltaX, start.x - (box.x - obstacleMargin)],
    [deltaX, box.x + box.width + obstacleMargin - start.x],
    [-deltaY, start.y - (box.y - obstacleMargin)],
    [deltaY, box.y + box.height + obstacleMargin - start.y],
  ] as const;
  let enter = 0;
  let exit = 1;

  for (const [direction, distance] of checks) {
    if (direction === 0) {
      if (distance < 0) {
        return false;
      }
      continue;
    }

    const ratio = distance / direction;
    [enter, exit] = direction < 0 ? [Math.max(enter, ratio), exit] : [enter, Math.min(exit, ratio)];
  }

  return enter < exit;
}

function toBoxCorners(box: FlowEdgeBox): readonly FlowPoint[] {
  return [
    { x: box.x, y: box.y },
    { x: box.x + box.width, y: box.y },
    { x: box.x, y: box.y + box.height },
    { x: box.x + box.width, y: box.y + box.height },
  ];
}

function subtract(left: FlowPoint, right: FlowPoint): FlowPoint {
  return { x: left.x - right.x, y: left.y - right.y };
}

function dot(left: FlowPoint, right: FlowPoint): number {
  return left.x * right.x + left.y * right.y;
}
