import { toMindmapSubtreeIds } from "./mindmap-tree";
import type { MindmapBranch, MindmapDiagram } from "./types";

export type NewMindmapBranch = {
  /** この枝の隣（すぐ後ろ）に足す。なければ、親の子のいちばん後ろに足す。 */
  readonly afterId?: string;
  readonly id: string;
  readonly label: string;
  /** 中心の言葉を書くときだけ undefined。 */
  readonly parentId: string | undefined;
};

/** 枝を足す。足す場所の枝がもうないとき、2つめの中心、もう足した枝は足さない。 */
export function addMindmapBranch(
  diagram: MindmapDiagram,
  { afterId, id, label, parentId }: NewMindmapBranch,
): MindmapDiagram {
  const { branches } = diagram.mindmapModel;
  const branch = { id, label, parentId };
  if (parentId === undefined)
    return branches.length === 0 ? withBranches(diagram, [branch]) : diagram;
  const ids = new Set(branches.map((item) => item.id));
  if (!ids.has(parentId) || ids.has(id)) return diagram;
  const previous = branches.find((item) => item.id === afterId && item.parentId === parentId);
  // 隣の枝も、親も、その下の枝のいちばん後ろの次に入れると、ファイルに書く順になる。
  const before = toMindmapSubtreeIds(branches, [previous?.id ?? parentId]);
  const index = branches.findLastIndex((item) => before.has(item.id)) + 1;
  return withBranches(diagram, branches.toSpliced(index, 0, branch));
}

export function renameMindmapBranch(
  diagram: MindmapDiagram,
  { id, label }: Pick<MindmapBranch, "id" | "label">,
): MindmapDiagram {
  return withBranches(
    diagram,
    diagram.mindmapModel.branches.map((branch) =>
      branch.id === id ? Object.assign({}, branch, { label }) : branch,
    ),
  );
}

/** 枝を、その下の枝と一緒に消す。中心は消さない。 */
export function removeMindmapBranches(
  diagram: MindmapDiagram,
  ids: readonly string[],
): MindmapDiagram {
  const { branches } = diagram.mindmapModel;
  const removed = toMindmapSubtreeIds(branches, toRemovableMindmapIds(diagram, ids));
  return withBranches(
    diagram,
    branches.filter((branch) => !removed.has(branch.id)),
  );
}

/** 選んだもののうち、消せる枝。中心は、ほかの枝の親なので消せない。 */
export function toRemovableMindmapIds(
  { mindmapModel }: MindmapDiagram,
  ids: readonly string[],
): readonly string[] {
  const rootIds = new Set(
    mindmapModel.branches.filter(({ parentId }) => parentId === undefined).map(({ id }) => id),
  );
  return ids.filter((id) => !rootIds.has(id));
}

function withBranches(diagram: MindmapDiagram, branches: readonly MindmapBranch[]): MindmapDiagram {
  return { ...diagram, mindmapModel: { branches } };
}
