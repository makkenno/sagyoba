import { toC4NodeText } from "./c4-labels";
import type { FlowchartNode, FlowchartPosition, NodeShape } from "./types";

export type FlowPoint = {
  readonly x: number;
  readonly y: number;
};

export type FlowSize = {
  readonly height: number;
  readonly width: number;
};

const flowNodeSizes: Partial<Record<NodeShape, FlowSize>> = {
  circle: { height: 72, width: 72 },
  decision: { height: 88, width: 140 },
  fork: { height: 88, width: 42 },
  junction: { height: 42, width: 42 },
  terminal: { height: 42, width: 140 },
};

const defaultFlowNodeSize = { height: 42, width: 140 } as const satisfies FlowSize;
const fixedWidthNodeShapes = new Set<NodeShape>(["circle", "fork", "junction"]);
const nodeInlinePaddingByShape = new Map<NodeShape, number>([
  ["bang", 40],
  ["bolt", 60],
  ["brace", 60],
  ["brace-left", 60],
  ["braces", 60],
  ["collate", 60],
  ["data", 48],
  ["data-left", 48],
  ["decision", 44],
  ["display", 40],
  ["extract", 40],
  ["hexagon", 48],
  ["loop-limit", 40],
  ["manual-file", 40],
  ["manual-input", 48],
  ["manual-operation", 48],
]);

export function toFlowNodeSize(shape: NodeShape, label = ""): FlowSize {
  return withLabelWidth(flowNodeSizes[shape] ?? defaultFlowNodeSize, shape, label);
}

/** C4 の要素の幅。名前・種類・説明を折り返して読める幅にそろえる。 */
const c4NodeWidth = 220;
const c4NodeInlinePadding = 28;
const c4NodeLineHeight = 17;
const c4NodeBlockPadding = 24;
/** 円柱や横向きの円柱は、上下や左右の膨らみの分だけ余白を足す。 */
const c4ShapeExtraSize = new Map<NodeShape, FlowSize>([
  ["database", { height: 20, width: 0 }],
  ["stored-data", { height: 0, width: 28 }],
  ["terminal", { height: 4, width: 20 }],
]);

type FlowchartNodeSizeSource = Pick<
  FlowchartNode,
  "description" | "kind" | "label" | "shape" | "technology"
>;

/** ノードの大きさ。C4 の要素は3行（名前／[種類: 技術]／説明）が入る大きさにする。 */
export function toFlowchartNodeSize(node: FlowchartNodeSizeSource): FlowSize {
  const c4Text = toC4NodeText(node);

  if (c4Text === undefined) {
    return toFlowNodeSize(node.shape, node.label);
  }

  const extra = c4ShapeExtraSize.get(node.shape) ?? { height: 0, width: 0 };
  const textWidth = c4NodeWidth - c4NodeInlinePadding;
  const lineCount =
    countWrappedLines(c4Text.name, textWidth, 1) +
    (c4Text.typeLine === "" ? 0 : countWrappedLines(c4Text.typeLine, textWidth, 0.85)) +
    (c4Text.description === "" ? 0 : countWrappedLines(c4Text.description, textWidth, 0.9));

  return {
    height: c4NodeBlockPadding + lineCount * c4NodeLineHeight + extra.height,
    width: c4NodeWidth + extra.width,
  };
}

export function toFlowchartNodeCenter(
  node: FlowchartNodeSizeSource & Pick<FlowchartNode, "position">,
): FlowPoint {
  const size = toFlowchartNodeSize(node);

  return {
    x: node.position.x + size.width / 2,
    y: node.position.y + size.height / 2,
  };
}

function countWrappedLines(text: string, width: number, fontScale: number): number {
  if (text.trim() === "") {
    return 1;
  }

  return Math.max(1, Math.ceil((estimateLabelWidth(text) * fontScale) / width));
}

export function toFlowNodeCenter(
  position: FlowchartPosition,
  shape: NodeShape = "process",
  label = "",
): FlowPoint {
  const size = toFlowNodeSize(shape, label);

  return {
    x: position.x + size.width / 2,
    y: position.y + size.height / 2,
  };
}

/**
 * 線のラベルの最大の幅。キャンバスの .flow-edge-label の max-width と同じ値にする。
 * これより長い行は、切らずに折り返す。
 */
const flowEdgeLabelMaxWidth = 260;
const edgeLabelInlinePadding = 18;
const edgeLabelBlockPadding = 6;
const edgeLabelLineHeight = 16;
const edgeLabelSubLineHeight = 14;
/** 2行目以降（C4 の技術）は 10px の文字で書く。本文の 12px に対する比。 */
const edgeLabelSubFontScale = 10 / 12;
/** 本文の 12px の文字は、ノードの文字の見積もりより少し細い。 */
const edgeLabelFontScale = 12 / 13;

/** 線のラベルの箱の大きさ。1行目を本文、2行目以降を小さい文字として、折り返した行の数で高さを決める。 */
export function toFlowEdgeLabelSize(lines: readonly string[]): FlowSize {
  if (lines.length === 0) {
    return { height: 0, width: 0 };
  }

  const textMaxWidth = flowEdgeLabelMaxWidth - edgeLabelInlinePadding;
  const measured = lines.map((line, index) => {
    const scale = edgeLabelFontScale * (index === 0 ? 1 : edgeLabelSubFontScale);
    const width = estimateLabelWidth(line) * scale;

    return {
      height:
        Math.max(1, Math.ceil(width / textMaxWidth)) *
        (index === 0 ? edgeLabelLineHeight : edgeLabelSubLineHeight),
      width: Math.min(textMaxWidth, width),
    };
  });

  return {
    height: edgeLabelBlockPadding + measured.reduce((sum, line) => sum + line.height, 0),
    width: Math.ceil(Math.max(...measured.map((line) => line.width)) + edgeLabelInlinePadding),
  };
}

function withLabelWidth(size: FlowSize, shape: NodeShape, label: string): FlowSize {
  if (label.trim() === "" || fixedWidthNodeShapes.has(shape)) {
    return size;
  }

  return {
    ...size,
    width: Math.max(size.width, estimateLabelWidth(label) + toNodeInlinePadding(shape)),
  };
}

export function estimateLabelWidth(label: string): number {
  const normalizedLabel = label.replaceAll(/\s+/gu, " ").trim();
  const width = Array.from(normalizedLabel).reduce((sum, character) => {
    if (character === " ") {
      return sum + 4;
    }

    return sum + (isNarrowCharacter(character) ? 7.5 : 13);
  }, 0);

  return Math.ceil(width + 4);
}

function isNarrowCharacter(character: string): boolean {
  const codePoint = character.codePointAt(0) ?? 0;

  return codePoint <= 0xff || (codePoint >= 0xff61 && codePoint <= 0xff9f);
}

function toNodeInlinePadding(shape: NodeShape): number {
  return nodeInlinePaddingByShape.get(shape) ?? 24;
}
