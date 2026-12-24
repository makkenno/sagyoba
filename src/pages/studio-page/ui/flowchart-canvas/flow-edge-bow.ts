import { toBoxCenter, type FlowEdgeBox, type FlowEdgeOutlineEnd } from "./flow-edge-outline";
import type { FlowPoint } from "./flow-node-geometry";

/** 弧のふくらみ。両端の距離に対する割合で、相手が斜め45度にあるときに最も大きい。 */
const arcBow = 0.35;
/** 左右に並ぶ相手への弧を、相手の高さに対してどこまで引っ張るか。1 で相手の中心と同じ高さになる。 */
const maxSideReach = 1.2;
/** 上下の並びと左右の並びで弧の向きを入れ替えるときに、少しずつ変える範囲。 */
const stackingBlend = 0.25;

export type ArcBase = {
  readonly normal: FlowPoint;
  readonly offset: number;
  /** まっすぐ結んだときの端。 */
  readonly sourceEnd: FlowEdgeOutlineEnd;
  readonly targetEnd: FlowEdgeOutlineEnd;
};

/**
 * 弧を `normal` の向きへふくらませる量。相手が真横や真上・真下にあるときは 0 で、まっすぐになる。
 * 上下に並ぶ相手には横へ出て縦に入る向きに、左右に並ぶ相手には縦へ出て横に入る向きにふくらませる。
 * どちらも、枝分かれした線が外側へ広がる形になる。並べて引く線は、互いに離れる向きにふくらませる。
 */
export function toArcBow(source: FlowEdgeBox, target: FlowEdgeBox, base: ArcBase): number {
  const { normal, offset, sourceEnd, targetEnd } = base;
  const sourceCenter = toBoxCenter(source);
  const targetCenter = toBoxCenter(target);
  const deltaX = targetCenter.x - sourceCenter.x;
  const deltaY = targetCenter.y - sourceCenter.y;
  // 端どうしが中心の向きと逆に並ぶのは、2つの箱が重なっているとき。
  const gap = (targetEnd.x - sourceEnd.x) * normal.y - (targetEnd.y - sourceEnd.y) * normal.x;
  const length = Math.max(0, gap);
  const slant = (2 * deltaX * deltaY) / Math.max(deltaX ** 2 + deltaY ** 2, 1);
  const stacking = toStacking(source, target);

  if (offset !== 0) {
    return Math.abs(slant) * length * arcBow * Math.sign(offset);
  }

  if (stacking >= 0) {
    return -slant * length * arcBow * stacking;
  }

  // 横長の箱が左右に並ぶと傾きが小さいので、箱の大きさに対する傾きでふくらみを決める。
  const scaledX = deltaX / (source.width + target.width);
  const scaledY = deltaY / (source.height + target.height);
  const scaledSlant = (2 * scaledX * scaledY) / Math.max(scaledX ** 2 + scaledY ** 2, 0.001);
  const bow = Math.max(Math.abs(slant), Math.abs(scaledSlant)) * length * arcBow;
  // 弧を引っ張る点が相手の高さを大きく越えると、行きすぎて戻る線になる。
  const limit = (Math.abs(deltaY) / 2 / Math.max(Math.abs(normal.y), 0.001)) * maxSideReach;

  return Math.sign(slant) * Math.min(bow, limit) * -stacking;
}

/**
 * 2つの箱の並び方。1 は上下、-1 は左右。箱のあいだのすき間が広いほうの向きで決める。
 * 縦横のすき間が近いところでは少しずつ変え、箱を動かしても弧が急に反転しないようにする。
 */
function toStacking(source: FlowEdgeBox, target: FlowEdgeBox): number {
  const sourceCenter = toBoxCenter(source);
  const targetCenter = toBoxCenter(target);
  const gapX = Math.abs(targetCenter.x - sourceCenter.x) - (source.width + target.width) / 2;
  const gapY = Math.abs(targetCenter.y - sourceCenter.y) - (source.height + target.height) / 2;
  const total = Math.max(0, gapX) + Math.max(0, gapY);

  return total === 0 ? 0 : Math.max(-1, Math.min(1, (gapY - gapX) / (total * stackingBlend)));
}
