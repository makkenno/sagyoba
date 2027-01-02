import { useState, type RefObject } from "react";
import {
  addMindmapBranch,
  renameMindmapBranch,
  type MindmapDiagram,
  type NewMindmapBranch,
} from "../../../../entities/flowchart";
import type { MindmapDiagramEdit } from "../../model/flowchart-editor/use-text-diagram-history";
import type { MindmapCanvasProps, WritingFinish } from "./mindmap-types";

/** 書いている枝。新しい枝は、文のない枝を Mermaid が読めないので、書き終えるまで図に入れない。 */
type Draft = NewMindmapBranch & {
  readonly isNew: boolean;
  /** 書くのをやめたときに、選び直す枝。 */
  readonly returnId: string | undefined;
};

/** 枝の文を画面の上で書く。画面に出す図には、書いている文と、保存を待っている枝も入れる。 */
export function useMindmapWriting(
  { diagram, onClearSelection, onEdit, onSelect }: MindmapCanvasProps,
  canvasRef: RefObject<HTMLElement | null>,
) {
  const [draft, setDraft] = useState<Draft>();
  /** 書き終えて、まだ図に出ていない編集。続けて書けるように、先に画面へ出しておく。 */
  const [saving, setSaving] = useState<readonly MindmapDiagramEdit[]>([]);
  const saved = saving.reduce((current, edit) => edit(current), diagram);
  const shown = draft === undefined ? saved : withDraft(saved, draft);
  const select = (id: string | undefined) => {
    if (id !== undefined) onSelect({ id, type: "branch" });
  };
  const start = (next: Draft) => {
    onClearSelection();
    setDraft(next);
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
      start({ id, isNew: false, label: branch.label, parentId: branch.parentId, returnId: id });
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
        const label = draft.label.trim();
        if (label === "") {
          stop(draft.returnId, finish !== "blur");
          return;
        }
        const { afterId, id, isNew, parentId } = draft;
        save((current) =>
          isNew
            ? addMindmapBranch(current, { afterId, id, label, parentId })
            : renameMindmapBranch(current, { id, label }),
        );
        stop(id, finish === "done");
        if (finish === "child") startNew({ parentId: id }, id);
      },
    },
  };
}

function withDraft(diagram: MindmapDiagram, draft: Draft): MindmapDiagram {
  return draft.isNew ? addMindmapBranch(diagram, draft) : renameMindmapBranch(diagram, draft);
}
