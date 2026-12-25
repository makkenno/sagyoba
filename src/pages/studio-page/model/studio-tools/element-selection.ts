export type ClassDiagramSelection = {
  readonly id: string;
  readonly type: "class" | "note" | "relation";
};
export type ErDiagramSelection = { readonly id: string; readonly type: "entity" | "relationship" };
export type StateDiagramSelection = { readonly id: string; readonly type: "state" | "transition" };

/** クラス図・ER 図・状態遷移図で、主に選んでいるもの（編集の吹き出しに出すもの）。 */
export type ElementSelection = ClassDiagramSelection | ErDiagramSelection | StateDiagramSelection;

export function toClassSelection(
  selection: ElementSelection | undefined,
): ClassDiagramSelection | undefined {
  return selection?.type === "class" || selection?.type === "note" || selection?.type === "relation"
    ? { id: selection.id, type: selection.type }
    : undefined;
}

export function toErSelection(
  selection: ElementSelection | undefined,
): ErDiagramSelection | undefined {
  return selection?.type === "entity" || selection?.type === "relationship"
    ? { id: selection.id, type: selection.type }
    : undefined;
}

export function toStateSelection(
  selection: ElementSelection | undefined,
): StateDiagramSelection | undefined {
  return selection?.type === "state" || selection?.type === "transition"
    ? { id: selection.id, type: selection.type }
    : undefined;
}
