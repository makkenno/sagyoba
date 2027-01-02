import type { ReactFlowInstance } from "@xyflow/react";
import { useRef, useState } from "react";
import {
  layoutMindmap,
  removeMindmapBranches,
  toRemovableMindmapIds,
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
  const selectedId = selection?.id;
  const canvasNodes = useTransientNodes({
    diagramKey: `${diagram.id}:${diagram.updatedAt}`,
    nodes: toMindmapNodes({
      boxes,
      branches,
      draftId: writing.draftId,
      onRename: writing.startRename,
      selectedId,
      writing: writing.writing,
    }),
    selection,
  });
  const targetId = writing.draftId ?? selectedId;
  useBranchInView(instance, canvasRef, targetId === undefined ? undefined : boxes.get(targetId));

  const addChild = () => {
    const parentId = selectedId ?? branches.at(0)?.id;
    if (parentId === undefined) writing.startRoot();
    else writing.startChild(parentId);
  };
  const removableIds = toRemovableMindmapIds(diagram, canvasNodes.selectedIds);
  const deleteSelection = () => {
    if (removableIds.length === 0) return;
    const parentId = diagram.mindmapModel.branches.find(({ id }) => id === selectedId)?.parentId;
    // 続けてキーで操作できるように、消した枝の親を選ぶ。
    if (parentId === undefined) onClearSelection();
    else onSelect({ id: parentId, type: "branch" });
    void onEdit((current) => removeMindmapBranches(current, removableIds));
  };
  const withSelected = (action: (id: string) => void) => () => {
    if (selectedId !== undefined) action(selectedId);
  };

  useMindmapKeys(canvasRef, selectedId !== undefined, {
    onAddChild: addChild,
    onAddSibling: withSelected(writing.startSibling),
    onClear: onClearSelection,
    onDelete: deleteSelection,
    onMove: (move) => {
      const id = findMovedBranchId(branches, selectedId, move);
      if (id === undefined) return;
      onSelect({ id, type: "branch" });
      canvasRef.current?.focus({ preventScroll: true });
    },
    onRename: withSelected(writing.startRename),
  });
  useSelectAllShortcut({
    canvasRef,
    onSelectAll: () => {
      canvasNodes.selectAllNodes();
      onClearSelection();
    },
  });

  return {
    addChild,
    canAddSibling: branches.some(({ id, parentId }) => id === targetId && parentId !== undefined),
    canvasNodes,
    canvasRef,
    deleteSelection: removableIds.length === 0 ? undefined : deleteSelection,
    edges: toMindmapEdges(branches),
    isEmpty: branches.length === 0,
    setInstance,
    startRename: withSelected(writing.startRename),
    startSibling: withSelected(writing.startSibling),
    targetId,
  };
}
