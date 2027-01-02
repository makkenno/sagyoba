import type { MindmapShape } from "./types";

/** Mermaid の箱の形の番号（mindmapDb の nodeType）と、文を囲む記号。画面では、どれも同じ箱で描く。 */
const shapes: readonly {
  readonly brackets: readonly [open: string, close: string];
  readonly shape: MindmapShape;
  readonly type: number;
}[] = [
  { brackets: ["(", ")"], shape: "rounded", type: 1 },
  { brackets: ["[", "]"], shape: "rect", type: 2 },
  { brackets: ["((", "))"], shape: "circle", type: 3 },
  { brackets: [")", "("], shape: "cloud", type: 4 },
  { brackets: ["))", "(("], shape: "bang", type: 5 },
  { brackets: ["{{", "}}"], shape: "hexagon", type: 6 },
];

export function toMindmapShape(type: number): MindmapShape | undefined {
  return shapes.find((item) => item.type === type)?.shape;
}

export function toMindmapBrackets(
  shape: MindmapShape | undefined,
): readonly [open: string, close: string] | undefined {
  return shapes.find((item) => item.shape === shape)?.brackets;
}
