import type { ReactFlowInstance } from "@xyflow/react";
import { useRef, useState } from "react";
import {
  layoutMindmap,
  removeMindmapBranches,
  toRemovableMindmapIds,
  type MindmapBranch,
} from "../../../../entities/flowchart";
import { useSelectAllShortcut } from "../diagram-canvas/use-select-all-shortcut";
import { useTransientNodes } from "../diagram-canvas/use-transient-nodes";
import { toMindmapEdges, toMindmapNodes } from "./mindmap-elements";
import { findMovedBranchId } from "./mindmap-moves";
import type { MindmapCanvasProps, MindmapEdge, MindmapNode } from "./mindmap-types";
import { useBranchInView } from "./use-branch-in-view";
import { useMindmapKeys } from "./use-mindmap-keys";
import { useMindmapWriting } from "./use-mindmap-writing";

export function useMindmapCanvas(props: MindmapCanvasProps) {
  const { diagram, onClearSelection, onEdit, onSelect, selection } = props;
  const canvasRef = useRef<HTMLElement>(null);
  const [instance, setInstance] = useState<ReactFlowInstance<MindmapNode, MindmapEdge>>();
  const writing = useMindmapWriting(props, canvasRef);
  const { branches } = writing.shown.mindmapModel;
  const boxes = layoutMindmap(branches);
  // 選んでいた枝がファイルから消えたら、何も選んでいないことにする。
  const selectedId = branches.find(({ id }) => id === selection?.id)?.id;
  const canvasNodes = useTransientNodes({
    diagramKey: `${diagram.id}:${diagram.updatedAt}`,
    nodes: toMindmapNodes({
      boxes,
      branches,
      draftId: writing.draftId,
      selectedId,
      writing: writing.writing,
    }),
    selection,
  });
  const targetId = writing.draftId ?? selectedId;
  useBranchInView(instance, canvasRef, targetId === undefined ? undefined : boxes.get(targetId));

  // まとめて選んだ印も一緒に消す。残すと、次に何も選んでいないときに、前の枝が選ばれて見える。
  const clearSelection = () => {
    canvasNodes.deselectAllNodes();
    onClearSelection();
  };
  const actions = toWritingActions({ branches, clearSelection, selectedId, writing });
  const removableIds = toRemovableMindmapIds(diagram, canvasNodes.selectedIds);
  const deleteSelection = () => {
    if (removableIds.length === 0) return;
    const parentId = diagram.mindmapModel.branches.find(({ id }) => id === selectedId)?.parentId;
    // 続けてキーで操作できるように、消した枝の親を選ぶ。
    if (parentId === undefined) onClearSelection();
    else onSelect({ id: parentId, type: "branch" });
    void onEdit((current) => removeMindmapBranches(current, removableIds));
  };
  useMindmapKeys(canvasRef, selectedId !== undefined, {
    onAddChild: actions.addChild,
    onAddSibling: actions.addSibling,
    onClear: clearSelection,
    onDelete: deleteSelection,
    onMove: (move) => {
      const id = findMovedBranchId(branches, selectedId, move);
      if (id === undefined) return;
      onSelect({ id, type: "branch" });
      canvasRef.current?.focus({ preventScroll: true });
    },
    onRename: actions.renameSelected,
  });
  useSelectAllShortcut({
    canvasRef,
    onSelectAll: () => {
      canvasNodes.selectAllNodes();
      onClearSelection();
    },
  });

  return {
    ...actions,
    canAddSibling: branches.some(({ id, parentId }) => id === targetId && parentId !== undefined),
    canvasNodes,
    canvasRef,
    deleteSelection: removableIds.length === 0 ? undefined : deleteSelection,
    edges: toMindmapEdges(branches),
    isEmpty: branches.length === 0,
    setInstance,
    selectedLabel: branches.find(({ id }) => id === selectedId)?.label,
    targetId,
  };
}

/** 選んでいる枝から、書き始める操作。 */
function toWritingActions({
  branches,
  clearSelection,
  selectedId,
  writing,
}: {
  readonly branches: readonly MindmapBranch[];
  readonly clearSelection: () => void;
  readonly selectedId: string | undefined;
  readonly writing: ReturnType<typeof useMindmapWriting>;
}) {
  const start = (action: () => void) => {
    clearSelection();
    action();
  };
  const renameBranch = (id: string) => {
    start(() => {
      writing.startRename(id);
    });
  };
  return {
    /** 何も選んでいなければ、中心の子を足す。 */
    addChild: () => {
      const parentId = selectedId ?? branches.at(0)?.id;
      start(() => {
        if (parentId === undefined) writing.startRoot();
        else writing.startChild(parentId);
      });
    },
    addSibling: () => {
      // 中心の隣には足せないので、選んだままにする。
      if (branches.find(({ id }) => id === selectedId)?.parentId === undefined) return;
      start(() => {
        if (selectedId !== undefined) writing.startSibling(selectedId);
      });
    },
    renameBranch,
    renameSelected: () => {
      if (selectedId !== undefined) renameBranch(selectedId);
    },
  };
}
