import { createAvailableId } from "./diagram-element-id";
import {
  canHaveSequenceBranches,
  resolveSequenceFragmentKind,
  type SequenceFragmentKind,
  toSequenceFragmentKind,
} from "./sequence-fragment-kinds";
import { normalizeSequenceDiagram } from "./sequence-fragment-placement";
import { toSequenceFragmentBranches } from "./sequence-fragment-tree";
import type { SequenceDiagram, SequenceExtension, SequenceFragmentMembership } from "./types";

/** 枠の種類を変える。区切りを持てない種類にするときは、区切りの中身を最初の区切りへまとめる。 */
export function changeSequenceFragmentKind(
  diagram: SequenceDiagram,
  input: { readonly fragmentId: string; readonly kind: SequenceFragmentKind },
): SequenceDiagram {
  return updateFragment(diagram, input.fragmentId, (fragment) =>
    fragment.kind === input.kind
      ? fragment
      : {
          ...fragment,
          branches: canHaveSequenceBranches(input.kind)
            ? toSequenceFragmentBranches(fragment)
            : undefined,
          kind: input.kind,
        },
  );
}

/** Alt の else などの区切りを、枠の最後に足す。 */
export function addSequenceFragmentBranch(
  diagram: SequenceDiagram,
  input: { readonly fragmentId: string; readonly label?: string },
): SequenceDiagram {
  return updateFragment(diagram, input.fragmentId, (fragment) => {
    const kind = toSequenceFragmentKind(fragment.kind);

    if (kind === undefined || !canHaveSequenceBranches(kind)) {
      return fragment;
    }

    const branches = toSequenceFragmentBranches(fragment);
    const branch = {
      id: createAvailableId(
        "branch",
        branches.map((candidate) => candidate.id),
      ),
      label: input.label ?? resolveSequenceFragmentKind(kind).defaultBranchLabel ?? "",
    };

    return { ...fragment, branches: [...branches, branch] };
  });
}

/** 区切りを消す。区切りの中身は、1つ前の区切りの最後へ移す。 */
export function removeSequenceFragmentBranch(
  diagram: SequenceDiagram,
  input: { readonly branchId: string; readonly fragmentId: string },
): SequenceDiagram {
  const base = normalizeSequenceDiagram(diagram);
  const fragment = base.extensions?.find((extension) => extension.id === input.fragmentId);
  const branches = fragment === undefined ? [] : toSequenceFragmentBranches(fragment);
  const index = branches.findIndex((branch) => branch.id === input.branchId);

  if (fragment === undefined || index < 0) {
    return diagram;
  }

  const move = { from: input, previousSectionId: branches[index - 1]?.id };
  const remainingBranches = branches.toSpliced(index, 1);

  return normalizeSequenceDiagram({
    ...base,
    extensions: base.extensions?.map((extension) =>
      moveToPreviousSection(
        extension.id === input.fragmentId
          ? Object.assign({}, extension, { branches: remainingBranches })
          : extension,
        move,
      ),
    ),
    messages: base.messages.map((message) => moveToPreviousSection(message, move)),
  });
}

function moveToPreviousSection<T extends SequenceFragmentMembership>(
  item: T,
  move: {
    readonly from: { readonly branchId: string; readonly fragmentId: string };
    readonly previousSectionId: string | undefined;
  },
): T {
  return item.parentId === move.from.fragmentId && item.sectionId === move.from.branchId
    ? Object.assign({}, item, { sectionId: move.previousSectionId })
    : item;
}

export function renameSequenceFragmentBranch(
  diagram: SequenceDiagram,
  input: { readonly branchId: string; readonly fragmentId: string; readonly label: string },
): SequenceDiagram {
  return updateFragment(diagram, input.fragmentId, (fragment) => ({
    ...fragment,
    branches: toSequenceFragmentBranches(fragment).map((branch) =>
      branch.id === input.branchId ? Object.assign({}, branch, { label: input.label }) : branch,
    ),
  }));
}

function updateFragment(
  diagram: SequenceDiagram,
  fragmentId: string,
  update: (fragment: SequenceExtension) => SequenceExtension,
): SequenceDiagram {
  const base = normalizeSequenceDiagram(diagram);
  const fragment = base.extensions?.find((extension) => extension.id === fragmentId);
  const nextFragment = fragment === undefined ? undefined : update(fragment);

  if (fragment === undefined || nextFragment === undefined || nextFragment === fragment) {
    return diagram;
  }

  return normalizeSequenceDiagram({
    ...base,
    extensions: base.extensions?.map((extension) =>
      extension.id === fragmentId ? nextFragment : extension,
    ),
  });
}
