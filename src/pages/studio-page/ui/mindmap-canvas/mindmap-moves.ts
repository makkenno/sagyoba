import type { MindmapBranch } from "../../../../entities/flowchart";

export type MindmapMove = "down" | "left" | "right" | "up";

/** 矢印キーで選ぶ枝。左は親、右は最初の子、上下は同じ深さの隣。何も選んでいなければ中心。 */
export function findMovedBranchId(
  branches: readonly MindmapBranch[],
  selectedId: string | undefined,
  move: MindmapMove,
): string | undefined {
  const selected = branches.find(({ id }) => id === selectedId);
  if (selected === undefined) return branches.at(0)?.id;
  if (move === "left") return selected.parentId;
  if (move === "right") return branches.find(({ parentId }) => parentId === selected.id)?.id;
  return findSameDepthId(branches, selected, move === "up" ? -1 : 1);
}

function findSameDepthId(
  branches: readonly MindmapBranch[],
  selected: MindmapBranch,
  step: -1 | 1,
): string | undefined {
  const depths = toDepths(branches);
  const row = branches.filter(({ id }) => depths.get(id) === depths.get(selected.id));
  const index = row.indexOf(selected) + step;
  return index < 0 ? undefined : row.at(index)?.id;
}

/** 枝は親より後に並んでいるので、前から見ると、親の深さが先に決まる。 */
function toDepths(branches: readonly MindmapBranch[]): ReadonlyMap<string, number> {
  const depths = new Map<string, number>();
  for (const { id, parentId } of branches) depths.set(id, (depths.get(parentId ?? "") ?? -1) + 1);
  return depths;
}
