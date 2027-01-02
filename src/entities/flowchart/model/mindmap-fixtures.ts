import { mindmapTemplate } from "./mindmap-template";
import { trickyText } from "./tricky-text-fixture";
import type { MindmapDiagram } from "./types";

/** 記号を含む文、同じ文の枝、画面では使わない形。 */
export const trickyMindmap: MindmapDiagram = {
  ...mindmapTemplate,
  mindmapModel: {
    branches: [
      { id: "b1", label: trickyText, parentId: undefined, shape: "circle", textId: "root" },
      ...[
        "mindmap の話",
        "MINDMAP",
        "::icon(x)",
        "(a) [b] {c}",
        "R&D &amp; #35;",
        "`code` \\ 50%",
        "1行目\n2行目",
        "end",
        "- 箇条書き",
        "%% メモ",
        "同じ",
      ].map((label, index) => ({ id: `c${index}`, label, parentId: "b1" })),
      { id: "d1", label: "同じ", parentId: "b1" },
      { id: "d2", label: "同じ", parentId: "d1", shape: "cloud" as const },
      { id: "d3", label: "a(b", parentId: "d2", shape: "bang" as const, textId: "x" },
      { id: "d4", label: "六角", parentId: "d1", shape: "hexagon" as const },
    ],
  },
};

export const unnamedMindmap: MindmapDiagram = {
  ...mindmapTemplate,
  mindmapModel: {
    branches: [
      { id: "b1", label: "中心", parentId: undefined },
      { id: "b2", label: "", parentId: "b1" },
    ],
  },
};

/** アイコンや class など、画面に出さないものを含むファイル。 */
export const handWrittenMindmap = `---
title: カフェの改善
---
mindmap
  %% 説明
  root((カフェ))
    メニュー
      ::icon(fa fa-mug-hot)
      :::hot
      ゆず茶
    a["お店 (本店)"]
`;
