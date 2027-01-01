import type { TextDiagramPosition } from "../../../../entities/flowchart";

export type PlaceSize = { readonly height: number; readonly width: number };
export type PlaceRect = TextDiagramPosition & PlaceSize;

/** ほかの箱とのあいだに空ける幅。 */
const placeGap = 24;
/** 枠の中に置くとき、枠の端から空ける幅。複合状態の枠が、中身に合わせて広がらないだけ空ける。 */
const frameInset = 56;

type FreePlaceInput = {
  /** 置いてよい範囲。省くと、どこまでも探す。 */
  readonly area?: PlaceRect;
  readonly boxes: readonly PlaceRect[];
  /** グループなどの枠。中に丸ごと入る場所は、allowInsideFrames のときだけ使う。 */
  readonly frames: readonly PlaceRect[];
  readonly allowInsideFrames?: boolean;
  readonly size: PlaceSize;
  /** 箱を置きたい場所（箱の左上）。 */
  readonly start: TextDiagramPosition;
};

/**
 * どの箱にも重ならない場所（箱の左上）のうち、start にいちばん近い所。なければ undefined。
 * いちばん近い空きは、start と同じ列か行、ほかの箱のすぐ隣、範囲の端のどれかなので、その組み合わせだけを調べる。
 */
export function findFreePlace(input: FreePlaceInput): TextDiagramPosition | undefined {
  const size = { height: Math.ceil(input.size.height), width: Math.ceil(input.size.width) };
  const start = { x: Math.round(input.start.x), y: Math.round(input.start.y) };
  const boxes = input.boxes.map((box) => toBlockedRect(box));
  const frames = input.frames.map((frame) => toBlockedRect(frame));
  const insides = input.allowInsideFrames === true ? input.frames : [];
  const edges = [...boxes, ...frames, ...insides.map((frame) => toInsideEdges(frame, size))];
  const area = input.area;
  const xs = toCandidates(
    start.x,
    edges.flatMap(({ width, x }) => [x - size.width, x + width]),
    area && { max: Math.floor(area.x + area.width) - size.width, min: Math.ceil(area.x) },
  );
  const ys = toCandidates(
    start.y,
    edges.flatMap(({ height, y }) => [y - size.height, y + height]),
    area && { max: Math.floor(area.y + area.height) - size.height, min: Math.ceil(area.y) },
  );
  const isFree = (place: TextDiagramPosition) => {
    const rect = { ...place, ...size };
    return (
      !boxes.some((box) => isOverlapping(rect, box)) &&
      !frames.some(
        (frame, index) =>
          isOverlapping(rect, frame) && !(index in insides && isInside(rect, insides[index])),
      )
    );
  };
  return findNearest(xs, ys, start, isFree);
}

/** 近い順に並んだ x と y から、条件に合ういちばん近い組を探す。 */
function findNearest(
  xs: readonly number[],
  ys: readonly number[],
  start: TextDiagramPosition,
  isFree: (place: TextDiagramPosition) => boolean,
): TextDiagramPosition | undefined {
  let nearest: TextDiagramPosition | undefined;
  let nearestDistance = Infinity;
  for (const x of xs) {
    if (Math.abs(x - start.x) >= nearestDistance) break;
    for (const y of ys) {
      const distance = Math.hypot(x - start.x, y - start.y);
      if (distance >= nearestDistance) break;
      if (!isFree({ x, y })) continue;
      nearest = { x, y };
      nearestDistance = distance;
    }
  }
  return nearest;
}

/** 調べる座標を、start に近い順に並べる。同じ近さなら、右と下を先にする。 */
function toCandidates(
  start: number,
  edges: readonly number[],
  range: { readonly max: number; readonly min: number } | undefined,
): readonly number[] {
  const values = range === undefined ? [start, ...edges] : [start, range.min, range.max, ...edges];
  return [...new Set(values)]
    .filter((value) => range === undefined || (value >= range.min && value <= range.max))
    .toSorted((left, right) => Math.abs(left - start) - Math.abs(right - start) || right - left);
}

/** 箱のまわりの空きも含めて、置けない範囲。端数で触れないように、外側の整数にそろえる。 */
function toBlockedRect({ height, width, x, y }: PlaceRect): PlaceRect {
  const left = Math.floor(x) - placeGap;
  const top = Math.floor(y) - placeGap;
  return {
    height: Math.ceil(y + height) + placeGap - top,
    width: Math.ceil(x + width) + placeGap - left,
    x: left,
    y: top,
  };
}

/** 枠の内側の端にぴったり入る場所が、x - size と x + width の形で出るようにした矩形。 */
function toInsideEdges(frame: PlaceRect, size: PlaceSize): PlaceRect {
  const left = Math.ceil(frame.x) + frameInset + size.width;
  const top = Math.ceil(frame.y) + frameInset + size.height;
  return {
    height: Math.floor(frame.y + frame.height) - frameInset - size.height - top,
    width: Math.floor(frame.x + frame.width) - frameInset - size.width - left,
    x: left,
    y: top,
  };
}

function isOverlapping(left: PlaceRect, right: PlaceRect): boolean {
  return (
    left.x < right.x + right.width &&
    right.x < left.x + left.width &&
    left.y < right.y + right.height &&
    right.y < left.y + left.height
  );
}

function isInside(rect: PlaceRect, frame: PlaceRect): boolean {
  return (
    rect.x >= frame.x + frameInset &&
    rect.y >= frame.y + frameInset &&
    rect.x + rect.width <= frame.x + frame.width - frameInset &&
    rect.y + rect.height <= frame.y + frame.height - frameInset
  );
}
