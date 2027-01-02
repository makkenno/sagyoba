import { useState, type RefObject } from "react";
import type { NewMindmapBranch } from "../../../../entities/flowchart";
import type { MindmapDiagramEdit } from "../../model/flowchart-editor/use-text-diagram-history";
import { applyDraft, isUnchangedDraft, toAncestorIds, type MindmapDraft } from "./mindmap-draft";
import type { MindmapCanvasProps, WritingFinish } from "./mindmap-types";

/** 枝の文を画面の上で書く。画面に出す図には、書いている文と、保存を待っている枝も入れる。 */
export function useMindmapWriting(
  { diagram, onClearSelection, onEdit, onSelect }: MindmapCanvasProps,
  canvasRef: RefObject<HTMLElement | null>,
) {
  const [draft, setDraft] = useState<MindmapDraft>();
  /** 書き終えて、まだ図に出ていない編集。続けて書けるように、先に画面へ出しておく。 */
  const [saving, setSaving] = useState<readonly MindmapDiagramEdit[]>([]);
  const saved = saving.reduce((current, edit) => edit(current), diagram);
  const shown = draft === undefined ? saved : applyDraft(saved, draft);
  const select = (id: string | undefined) => {
    if (id !== undefined) onSelect({ id, type: "branch" });
  };
  const start = (next: Omit<MindmapDraft, "ancestorIds">) => {
    onClearSelection();
    setDraft({ ...next, ancestorIds: toAncestorIds(shown, next.parentId) });
  };
  const startNew = (place: Pick<NewMindmapBranch, "afterId" | "parentId">, returnId?: string) => {
    start({ ...place, id: crypto.randomUUID(), isNew: true, label: "", returnId });
  };
  const save = (edit: MindmapDiagramEdit) => {
    setSaving((current) => [...current, edit]);
    void onEdit(edit).finally(() => {
      setSaving((current) => current.filter((item) => item !== edit));
    });
  };
  const stop = (id: string | undefined, isFocusMoved: boolean) => {
    setDraft(undefined);
    select(id);
    if (isFocusMoved) canvasRef.current?.focus({ preventScroll: true });
  };

  return {
    draftId: draft?.id,
    shown,
    startChild: (parentId: string) => {
      startNew({ parentId }, parentId);
    },
    startRename: (id: string) => {
      const branch = shown.mindmapModel.branches.find((item) => item.id === id);
      if (branch === undefined) return;
      const { label, parentId } = branch;
      start({ id, isNew: false, label, originalLabel: label, parentId, returnId: id });
    },
    startRoot: () => {
      startNew({ parentId: undefined });
    },
    /** 隣に足す。中心の隣には足せない。 */
    startSibling: (id: string) => {
      const parentId = shown.mindmapModel.branches.find((item) => item.id === id)?.parentId;
      if (parentId !== undefined) startNew({ afterId: id, parentId }, id);
    },
    writing: draft && {
      label: draft.label,
      onCancel: () => {
        stop(draft.returnId, true);
      },
      onChange: (label: string) => {
        setDraft({ ...draft, label });
      },
      onFinish: (finish: WritingFinish) => {
        const { id } = draft;
        const written = { ...draft, label: draft.label.trim() };
        if (written.label === "" || isUnchangedDraft(written)) {
          stop(draft.returnId, finish !== "blur");
          if (written.label !== "" && finish === "child") startNew({ parentId: id }, id);
          return;
        }
        save((current) => applyDraft(current, written));
        stop(id, finish === "done");
        if (finish === "child") startNew({ parentId: id }, id);
      },
    },
  };
}
