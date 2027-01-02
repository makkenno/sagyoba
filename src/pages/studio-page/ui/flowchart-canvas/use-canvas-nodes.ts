import { useState } from "react";
import {
  byOrder,
  toC4NodeText,
  toFlowchartNodeSize,
  toFlowNodeSize,
  type FlowchartDiagram,
  type SelectedElement,
} from "../../../../entities/flowchart";
import { useTransientNodes } from "../diagram-canvas/use-transient-nodes";
import type { FlowCanvasElement, FlowCanvasNode } from "./flow-canvas-types";
import { toGroupAnchorNodes } from "./flow-group-layout";

type UseCanvasNodesInput = {
  readonly diagram: FlowchartDiagram;
  /** グループの枠につなぐ点の位置を決める図。ドラッグ中は枠の広がりを反映した図を渡す。 */
  readonly groupLayoutDiagram?: FlowchartDiagram;
  readonly onChangeNodeLabel: (nodeId: string, label: string) => void;
  readonly onClearSelection: () => void;
  readonly selectedElement: SelectedElement | undefined;
  readonly onSelectElement: (element: SelectedElement) => void;
};

export function useCanvasNodes({
  diagram,
  groupLayoutDiagram = diagram,
  onChangeNodeLabel,
  onClearSelection,
  selectedElement,
  onSelectElement,
}: UseCanvasNodesInput) {
  const [editingNodeId, setEditingNodeId] = useState<string | undefined>();
  const sourceNodes = toCanvasFlowNodes({
    diagram,
    editingNodeId,
    onBeginEdit: setEditingNodeId,
    onCancelEdit: () => {
      setEditingNodeId(undefined);
    },
    onCommitLabel: (nodeId, label) => {
      setEditingNodeId(undefined);
      onChangeNodeLabel(nodeId, label);
    },
    selectedElement,
  });
  const { deselectAllNodes, handleNodesChange, nodes, selectAllNodes, selectNodes } =
    useTransientNodes<FlowCanvasElement>({
      diagramKey: toUnsavedPositionResetKey(diagram, editingNodeId, selectedElement),
      nodes: [...toGroupAnchorNodes(groupLayoutDiagram), ...sourceNodes],
      selection: selectedElement,
    });

  return {
    beginEditingNode: setEditingNodeId,
    canvasNodes: nodes,
    clearEditingNode: () => {
      setEditingNodeId(undefined);
    },
    clearElementSelection: () => {
      deselectAllNodes();
      onClearSelection();
    },
    handleNodesChange,
    selectAllNodes: () => {
      selectAllNodes();
      setEditingNodeId(undefined);
      onClearSelection();
    },
    selectNodes: (nodeIds: readonly string[]) => {
      const lastId = nodeIds.at(-1);
      if (lastId === undefined) return;
      const nextSelection: SelectedElement = { id: lastId, type: "node" };
      selectNodes(nodeIds, nextSelection);
      setEditingNodeId(undefined);
      onSelectElement(nextSelection);
    },
  };
}

function toUnsavedPositionResetKey(
  diagram: FlowchartDiagram,
  editingNodeId: string | undefined,
  selectedElement: SelectedElement | undefined,
): string {
  return [
    diagram.id,
    diagram.updatedAt,
    editingNodeId ?? "",
    selectedElement?.type ?? "",
    selectedElement?.id ?? "",
  ].join(":");
}

function toCanvasFlowNodes({
  diagram,
  editingNodeId,
  onBeginEdit,
  onCancelEdit,
  onCommitLabel,
  selectedElement,
}: {
  readonly diagram: FlowchartDiagram;
  readonly editingNodeId: string | undefined;
  readonly onBeginEdit: (nodeId: string) => void;
  readonly onCancelEdit: () => void;
  readonly onCommitLabel: (nodeId: string, label: string) => void;
  readonly selectedElement: SelectedElement | undefined;
}): FlowCanvasNode[] {
  return diagram.nodes.toSorted(byOrder).map((node): FlowCanvasNode => ({
    id: node.id,
    data: {
      color: node.color,
      description: node.description,
      isEditing: editingNodeId === node.id,
      kind: node.kind,
      label: node.label,
      onBeginEdit,
      onCancelEdit,
      onCommitLabel,
      shape: node.shape,
      technology: node.technology,
    },
    position: node.position,
    style: toCanvasNodeStyle(node),
    selected: selectedElement?.type === "node" && selectedElement.id === node.id,
    type: "flow-node",
    zIndex: 1,
  }));
}

/**
 * C4 の要素、丸、行の多いひし形は、グループの枠や自動整列で見積もる大きさと同じ大きさで描く。
 * ほかの形は、CSS が文字に合わせて伸ばす。
 */
function toCanvasNodeStyle(
  node: FlowchartDiagram["nodes"][number],
): { readonly height: number; readonly width: number } | undefined {
  const size = toFlowchartNodeSize(node);
  if (toC4NodeText(node) !== undefined || node.shape === "circle") return size;

  return node.shape === "decision" && size.height > toFlowNodeSize("decision").height
    ? size
    : undefined;
}
