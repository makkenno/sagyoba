import { countLabelLines, measureLabelText, measureText } from "./flowchart-label-wrap";
import type { NodeShape } from "./types";

type LabelArea = {
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  /** 折り返す幅。狭い形では、箱が横に広がりすぎないように、ふつうの箱より狭くする。 */
  readonly maxTextWidth?: number;
};

export type FlowNodeLabelFit = {
  /** 文が形の線に重ならない、いちばん小さい箱。 */
  readonly height: number;
  readonly maxTextWidth: number;
  /** 箱の真ん中から、文を置く場所の真ん中までのずれ。 */
  readonly offset: { readonly x: number; readonly y: number };
  readonly width: number;
};

/**
 * 箱の文字の最大の幅。これより長い行は折り返し、箱を縦に伸ばす。Mermaid の折り返しの幅（200px）に合わせる。
 * キャンバスの .flow-node の --flow-node-label-max-width と同じ値にする。
 */
export const nodeLabelMaxWidth = 200;
export const nodeLineHeight = 13 * 1.25;

/** 形の線は、幅160・高さ80の枠に描いて、箱の大きさに引き伸ばす（flow-node-shape-frame.tsx）。 */
const frame = { height: 80, width: 160 } as const;
const textGap = { height: 6, width: 8 } as const;

/** 線の枠の中で、文を置いても線に重ならない範囲。ひし形と丸は、文の量で縦横の比が変わるので別に求める。 */
const labelAreaByShape: Partial<Record<NodeShape, LabelArea>> = {
  asymmetric: { bottom: 74, left: 31, right: 141, top: 6 },
  bang: { bottom: 56, left: 30, right: 128, top: 17 },
  bolt: { bottom: 55, left: 54, maxTextWidth: 120, right: 106, top: 24 },
  brace: { bottom: 75, left: 38, right: 153, top: 5 },
  "brace-left": { bottom: 75, left: 7, right: 107, top: 5 },
  braces: { bottom: 75, left: 34, right: 126, top: 5 },
  card: { bottom: 68, left: 20, right: 140, top: 12 },
  collate: { bottom: 75, left: 64, maxTextWidth: 100, right: 96, top: 5 },
  data: { bottom: 67, left: 23, right: 137, top: 13 },
  "data-left": { bottom: 67, left: 23, right: 137, top: 13 },
  database: { bottom: 80, left: 13, right: 147, top: 0 },
  delay: { bottom: 67, left: 5, right: 133, top: 13 },
  "disk-storage": { bottom: 80, left: 13, right: 147, top: 0 },
  display: { bottom: 71, left: 21, right: 139, top: 9 },
  document: { bottom: 57, left: 5, right: 155, top: 5 },
  documents: { bottom: 52, left: 15, right: 145, top: 15 },
  event: { bottom: 73, left: 7, right: 153, top: 7 },
  extract: { bottom: 75, left: 43, maxTextWidth: 160, right: 117, top: 40 },
  flag: { bottom: 64, left: 9, right: 151, top: 16 },
  hexagon: { bottom: 66, left: 24, right: 136, top: 14 },
  "internal-storage": { bottom: 75, left: 33, right: 155, top: 25 },
  "lined-document": { bottom: 57, left: 5, right: 155, top: 5 },
  "lined-process": { bottom: 59, left: 5, right: 155, top: 21 },
  "loop-limit": { bottom: 66, left: 5, right: 135, top: 14 },
  "manual-file": { bottom: 40, left: 43, maxTextWidth: 160, right: 117, top: 5 },
  "manual-input": { bottom: 75, left: 25, right: 155, top: 14 },
  "manual-operation": { bottom: 75, left: 25, right: 135, top: 14 },
  "multi-process": { bottom: 75, left: 5, right: 143, top: 17 },
  "stored-data": { bottom: 75, left: 37, right: 123, top: 5 },
  subprocess: { bottom: 75, left: 21, right: 139, top: 5 },
  terminal: { bottom: 67, left: 19, right: 141, top: 13 },
};
const defaultLabelArea = { bottom: 75, left: 5, right: 155, top: 5 } as const satisfies LabelArea;
const shapesWithoutFit = new Set<NodeShape>(["circle", "decision", "fork", "junction"]);

/** 折り返した文が形の線に重ならない、箱の大きさと文の位置。1行で収まる文では、箱を変えない。 */
export function toFlowNodeLabelFit(shape: NodeShape, label: string): FlowNodeLabelFit | undefined {
  if (shapesWithoutFit.has(shape) || countLabelLines(label, nodeLabelMaxWidth) < 2) {
    return undefined;
  }

  const area: LabelArea = labelAreaByShape[shape] ?? defaultLabelArea;
  const maxTextWidth = area.maxTextWidth ?? nodeLabelMaxWidth;
  const longestLine = Math.max(...label.split("\n").map((line) => measureLabelText(line.trim())));
  const textWidth = Math.min(maxTextWidth, longestLine);
  const textHeight = countLabelLines(label, maxTextWidth) * nodeLineHeight;
  const height = Math.ceil(
    ((textHeight + textGap.height) * frame.height) / (area.bottom - area.top),
  );
  const width = Math.ceil(((textWidth + textGap.width) * frame.width) / (area.right - area.left));

  return {
    height,
    maxTextWidth,
    offset: {
      x: (area.left + area.right) / 2 / frame.width - 0.5,
      y: (area.top + area.bottom) / 2 / frame.height - 0.5,
    },
    width,
  };
}

export function estimateLabelWidth(label: string): number {
  return Math.max(...label.split("\n").map((line) => estimateLineWidth(line)));
}

export function estimateLineWidth(line: string): number {
  const normalizedLabel = line.replaceAll(/\s+/gu, " ").trim();

  return Math.ceil(measureText(normalizedLabel) + 4);
}
