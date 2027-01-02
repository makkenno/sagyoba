import type { MindmapBox, MindmapBranch } from "../../../../entities/flowchart";
import type { BranchWriting, MindmapEdge, MindmapNode } from "./mindmap-types";

/** 画面に出す枝の箱。位置と大きさは、いつも中身から決める。 */
export function toMindmapNodes(input: {
  readonly boxes: ReadonlyMap<string, MindmapBox>;
  readonly branches: readonly MindmapBranch[];
  readonly draftId: string | undefined;
  readonly selectedId: string | undefined;
  readonly writing: BranchWriting | undefined;
}): readonly MindmapNode[] {
  const hasSelection = input.selectedId !== undefined;
  return input.branches.flatMap(({ id, label, parentId }) => {
    const box = input.boxes.get(id);
    if (box === undefined) return [];
    const { height, width, x, y } = box;
    const isDraft = id === input.draftId;
    return [
      {
        ariaLabel: label,
        data: {
          isRoot: parentId === undefined,
          label,
          size: { height, width },
          writing: isDraft ? input.writing : undefined,
        },
        // Tab で図に入ったときは、選んでいる枝か、中心に止まる。
        focusable: id === input.selectedId || (!hasSelection && parentId === undefined),
        id,
        // 測り終わるまで箱が隠れると、書く欄にフォーカスを移せない。大きさは分かっているので、先に渡す。
        measured: { height, width },
        position: { x, y },
        selectable: !isDraft,
        selected: id === input.selectedId,
        type: "mindmap-branch" as const,
      },
    ];
  });
}

export function toMindmapEdges(branches: readonly MindmapBranch[]): MindmapEdge[] {
  return branches.flatMap(({ id, parentId }) =>
    parentId === undefined
      ? []
      : [{ focusable: false, id: `line:${id}`, selectable: false, source: parentId, target: id }],
  );
}
