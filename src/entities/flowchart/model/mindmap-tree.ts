import type { MindmapBranch } from "./types";

/** その枝の親から、中心までの枝。近い順。 */
export function toMindmapAncestors(
  branches: readonly MindmapBranch[],
  branch: MindmapBranch,
): readonly MindmapBranch[] {
  const byId = new Map(branches.map((item) => [item.id, item] as const));
  const ancestors: MindmapBranch[] = [];
  const seen = new Set([branch.id]);
  let parent = byId.get(branch.parentId ?? "");
  while (parent !== undefined && !seen.has(parent.id)) {
    seen.add(parent.id);
    ancestors.push(parent);
    parent = byId.get(parent.parentId ?? "");
  }
  return ancestors;
}

/** 選んだ枝と、その下のすべての枝の ID。枝は、親より後に並んでいる。 */
export function toMindmapSubtreeIds(
  branches: readonly MindmapBranch[],
  ids: readonly string[],
): ReadonlySet<string> {
  const subtree = new Set(ids);
  for (const { id, parentId } of branches) {
    if (parentId !== undefined && subtree.has(parentId)) subtree.add(id);
  }
  return subtree;
}

/** 親ごとの子。並びは、ファイルに書いた順。 */
export function toMindmapChildren(
  branches: readonly MindmapBranch[],
): ReadonlyMap<string | undefined, readonly MindmapBranch[]> {
  const children = new Map<string | undefined, MindmapBranch[]>();
  for (const branch of branches) {
    const siblings = children.get(branch.parentId);
    if (siblings === undefined) children.set(branch.parentId, [branch]);
    else siblings.push(branch);
  }
  return children;
}
