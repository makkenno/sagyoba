import {
  addMindmapBranch,
  renameMindmapBranch,
  type MindmapDiagram,
  type NewMindmapBranch,
} from "../../../../entities/flowchart";

/** 書いている枝。新しい枝は、文のない枝を Mermaid が読めないので、書き終えるまで図に入れない。 */
export type MindmapDraft = NewMindmapBranch & {
  /** 書き始めたときの、親から中心までの枝。近い順。 */
  readonly ancestorIds: readonly string[];
  readonly isNew: boolean;
  /** 書き直しを始めたときの文。 */
  readonly originalLabel?: string;
  /** 書くのをやめたときに、選び直す枝。 */
  readonly returnId: string | undefined;
};

/**
 * 書いている文を図に入れる。書いているあいだにファイルが変わり、書き直す枝や親がなくなっていたら、
 * 書いた文をなくさないように、残っているいちばん近い親の下に新しい枝として入れる。
 */
export function applyDraft(diagram: MindmapDiagram, draft: MindmapDraft): MindmapDiagram {
  const { branches } = diagram.mindmapModel;
  const ids = new Set(branches.map(({ id }) => id));
  if (ids.has(draft.id)) return draft.isNew ? diagram : renameMindmapBranch(diagram, draft);
  const parentId = draft.ancestorIds.find((id) => ids.has(id)) ?? branches.at(0)?.id;
  return addMindmapBranch(diagram, { ...draft, parentId });
}

/** 書き直しを始めて、文を変えずに終えたか。 */
export function isUnchangedDraft({ label, originalLabel }: MindmapDraft): boolean {
  return label === originalLabel?.trim();
}

export function toAncestorIds(
  { mindmapModel }: MindmapDiagram,
  parentId: string | undefined,
): readonly string[] {
  const parents = new Map(mindmapModel.branches.map((branch) => [branch.id, branch.parentId]));
  const ids: string[] = [];
  let id = parentId;
  while (id !== undefined && parents.has(id) && !ids.includes(id)) {
    ids.push(id);
    id = parents.get(id);
  }
  return ids;
}
