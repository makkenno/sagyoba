import { t } from "../../../shared/lib/i18n";
import type { SequenceExtensionKind } from "./types";

/** 枠（Mermaid の loop・alt などのブロック）の種類。 */
export type SequenceFragmentKind = Extract<
  SequenceExtensionKind,
  "alt" | "break" | "critical" | "loop" | "opt" | "parallel"
>;

type FragmentKindDefinition = {
  readonly branchKeyword?: "and" | "else" | "option";
  readonly defaultBranchLabel?: string;
  readonly defaultLabel: string;
  readonly id: SequenceFragmentKind;
  readonly keyword: string;
  readonly label: string;
};

/** キャンバスで選べる枠の種類。並びは、選ぶ欄に出す順。 */
export const sequenceFragmentKinds = [
  { defaultLabel: t("繰り返し条件"), id: "loop", keyword: "loop", label: t("loop（繰り返し）") },
  {
    branchKeyword: "else",
    defaultBranchLabel: t("その他"),
    defaultLabel: t("条件"),
    id: "alt",
    keyword: "alt",
    label: t("alt（条件分岐）"),
  },
  { defaultLabel: t("条件"), id: "opt", keyword: "opt", label: t("opt（あれば）") },
  {
    branchKeyword: "and",
    defaultBranchLabel: t("並行処理"),
    defaultLabel: t("並行処理"),
    id: "parallel",
    keyword: "par",
    label: t("par（並行）"),
  },
  {
    branchKeyword: "option",
    defaultBranchLabel: t("代替"),
    defaultLabel: t("重要区間"),
    id: "critical",
    keyword: "critical",
    label: t("critical（重要区間）"),
  },
  { defaultLabel: t("中断条件"), id: "break", keyword: "break", label: t("break（中断）") },
] as const satisfies readonly FragmentKindDefinition[];

export function isSequenceFragmentKind(kind: unknown): kind is SequenceFragmentKind {
  return sequenceFragmentKinds.some((candidate) => candidate.id === kind);
}

/** 枠と活性化は、中にメッセージやノートを入れられる。 */
export function isSequenceContainerKind(kind: SequenceExtensionKind): boolean {
  return kind === "activation" || isSequenceFragmentKind(kind);
}

export function resolveSequenceFragmentKind(kind: SequenceFragmentKind): FragmentKindDefinition {
  return (
    sequenceFragmentKinds.find((candidate) => candidate.id === kind) ?? sequenceFragmentKinds[0]
  );
}

/** else・and・option で区切りを足せる種類か。 */
export function canHaveSequenceBranches(kind: SequenceExtensionKind): boolean {
  return (
    isSequenceFragmentKind(kind) && resolveSequenceFragmentKind(kind).branchKeyword !== undefined
  );
}

export function toSequenceFragmentKind(value: unknown): SequenceFragmentKind | undefined {
  return isSequenceFragmentKind(value) ? value : undefined;
}
