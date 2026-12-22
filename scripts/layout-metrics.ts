/**
 * 自動整列の前後を比べるための、図の形の数値。座標はすべて図の座標（ズームを除いた px）。
 */

export type Point = { readonly x: number; readonly y: number };

export type Box = Point & { readonly height: number; readonly width: number };

export type RawEdge = { readonly id: string; readonly points: readonly Point[] };

/** ブラウザから受け取る、図の生の形。 */
export type RawLayout = {
  readonly edges: readonly RawEdge[];
  readonly groups: readonly Box[];
  readonly nodes: readonly (Box & { readonly id: string })[];
  readonly zoom: number;
};

export type LayoutMetrics = {
  readonly aspect: number;
  readonly crossings: number;
  readonly edgeThroughNode: number;
  readonly edges: number;
  readonly groups: number;
  readonly height: number;
  readonly meanAxisTilt: number;
  readonly meanDeviation: number;
  readonly nodes: number;
  readonly slantedOrCurvedEdges: number;
  readonly width: number;
  readonly zoom: number;
};

/** 端の点の近くとみなす距離。矢印がノードにつながる所の重なりを数えないため。 */
const nearDistance = 12;

export function toLayoutMetrics(layout: RawLayout): LayoutMetrics {
  const bounds = toBounds([...layout.nodes, ...layout.groups]);
  const shapes = layout.edges.map((edge) => toEdgeShape(edge.points));
  return {
    aspect: round(bounds.width / bounds.height, 2),
    crossings: countCrossings(layout.edges),
    edgeThroughNode: layout.edges.reduce(
      (sum, edge) => sum + countNodesPassed(edge.points, layout.nodes),
      0,
    ),
    edges: layout.edges.length,
    groups: layout.groups.length,
    height: Math.round(bounds.height),
    // 斜め・曲がった矢印: 両端を結ぶ線が縦か横から 15 度より傾くか、線がそこから 20px より膨らむ。
    meanAxisTilt: Math.round(mean(shapes.map((shape) => shape.axisTilt))),
    meanDeviation: Math.round(mean(shapes.map((shape) => shape.deviation))),
    nodes: layout.nodes.length,
    slantedOrCurvedEdges: shapes.filter((shape) => shape.deviation > 20 || shape.axisTilt > 15)
      .length,
    width: Math.round(bounds.width),
    zoom: round(layout.zoom, 3),
  };
}

function toBounds(boxes: readonly Box[]) {
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  return { height: bottom - top, width: right - left };
}

/** 両端を結ぶ線（弦）から最も離れた点の距離と、弦が縦か横の軸から傾いた角度。 */
function toEdgeShape(points: readonly Point[]) {
  const first = points[0] ?? { x: 0, y: 0 };
  const last = points.at(-1) ?? first;
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const chord = Math.hypot(dx, dy);
  const deviation =
    chord === 0
      ? 0
      : Math.max(
          ...points.map((point) => Math.abs(dx * (first.y - point.y) - (first.x - point.x) * dy)),
        ) / chord;
  const angle = (Math.atan2(Math.abs(dy), Math.abs(dx)) * 180) / Math.PI;
  return { axisTilt: Math.min(angle, 90 - angle), deviation };
}

/** 交わる矢印の組の数。端の点の近くで交わるもの（同じノードにつながる所）は数えない。 */
function countCrossings(edges: readonly RawEdge[]): number {
  return edges.reduce(
    (sum, edge, index) =>
      sum + edges.slice(index + 1).filter((other) => edgesCross(edge.points, other.points)).length,
    0,
  );
}

function edgesCross(a: readonly Point[], b: readonly Point[]): boolean {
  const ends = [a[0], a.at(-1), b[0], b.at(-1)].filter((point) => point !== undefined);
  const segmentsA = toSegments(a).filter(([start]) => !isNear(start, ends));
  const segmentsB = toSegments(b);
  return segmentsA.some(([p, q]) => segmentsB.some(([r, s]) => segmentsIntersect(p, q, r, s)));
}

function toSegments(points: readonly Point[]): (readonly [Point, Point])[] {
  return points.slice(1).map((point, index) => [points[index] ?? point, point] as const);
}

function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
  return cross(c, d, a) * cross(c, d, b) < 0 && cross(a, b, c) * cross(a, b, d) < 0;
}

function cross(p: Point, q: Point, r: Point): number {
  return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
}

function isNear(point: Point, others: readonly Point[]): boolean {
  return others.some((other) => Math.hypot(point.x - other.x, point.y - other.y) < nearDistance);
}

/** 矢印が、つないでいないノードの上を通る数。端の点が入っているノード（つないだノード）は除く。 */
function countNodesPassed(points: readonly Point[], nodes: readonly Box[]): number {
  const ends = [points[0], points.at(-1)].filter((point) => point !== undefined);
  const middle = points.filter((point) => !isNear(point, ends));
  return nodes.filter(
    (node) =>
      !ends.some((end) => isInside(end, node, -nearDistance)) &&
      middle.some((point) => isInside(point, node, 2)),
  ).length;
}

/** 箱の内側にあるか。inset が負なら、箱をその分だけ広げて判定する。 */
function isInside(point: Point, box: Box, inset: number): boolean {
  return (
    point.x > box.x + inset &&
    point.x < box.x + box.width - inset &&
    point.y > box.y + inset &&
    point.y < box.y + box.height - inset
  );
}

function mean(values: readonly number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function round(value: number, digits: number): number {
  return Number(value.toFixed(digits));
}
