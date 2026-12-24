import { useState } from "react";
import {
  toC4NodeText,
  toFlowchartNodeSize,
  type FlowchartDiagram,
  type SelectedElement,
} from "../../../../entities/flowchart";
import type { FlowCanvasElement, FlowCanvasNode } from "./flow-canvas-types";
import { toGroupAnchorNodes } from "./flow-group-layout";

type CanvasNodesState = {
  readonly nodes: readonly FlowCanvasNode[];
  readonly sourceKey: string;
  readonly selectionKey: string;
};

type UseCanvasNodesInput = {
  readonly diagram: FlowchartDiagram;
  /** グループの枠につなぐ点の位置を決める図。ドラッグ中は枠の広がりを反映した図を渡す。 */
  readonly groupLayoutDiagram?: FlowchartDiagram;
  readonly onChangeNodeLabel: (nodeId: string, label: string) => void;
  readonly selectedElement: SelectedElement | undefined;
  readonly onSelectElement: (element: SelectedElement) => void;
};

export function useCanvasNodes({
  diagram,
  groupLayoutDiagram = diagram,
  onChangeNodeLabel,
  selectedElement,
  onSelectElement,
}: UseCanvasNodesInput) {
  const [editingNodeId, setEditingNodeId] = useState<string | undefined>();
  const selectionKey = `${diagram.id}:${selectedElement?.type ?? ""}:${selectedElement?.id ?? ""}`;
  const sourceKey = toCanvasNodesSourceKey(diagram, editingNodeId, selectedElement);
  const editingActions = {
    onBeginEdit: setEditingNodeId,
    onCancelEdit: () => {
      setEditingNodeId(undefined);
    },
    onCommitLabel: (nodeId: string, label: string) => {
      setEditingNodeId(undefined);
      onChangeNodeLabel(nodeId, label);
    },
  };
  const sourceNodes = toCanvasFlowNodes({
    diagram,
    editingNodeId,
    ...editingActions,
    selectedElement,
  });
  const [canvasNodesState, setCanvasNodesState] = useState<CanvasNodesState>({
    nodes: sourceNodes,
    sourceKey,
    selectionKey,
  });
  const currentNodes = resolveCanvasNodes(canvasNodesState, sourceNodes, sourceKey, selectionKey);
  const groupAnchorNodes = toGroupAnchorNodes(groupLayoutDiagram);
  const canvasNodes = [...groupAnchorNodes, ...currentNodes];

  return {
    beginEditingNode: setEditingNodeId,
    canvasNodes,
    selectNodes: (nextDiagram: FlowchartDiagram, nodeIds: readonly string[]) => {
      const selectedIds = new Set(nodeIds);
      const lastId = nodeIds.at(-1);
      if (lastId === undefined) return;
      const nextSelection: SelectedElement = { id: lastId, type: "node" };
      const nodes = toCanvasFlowNodes({
        diagram: nextDiagram,
        editingNodeId: undefined,
        ...editingActions,
        selectedElement: nextSelection,
      });
      setCanvasNodesState({
        nodes: nodes.map((node) => Object.assign(node, { selected: selectedIds.has(node.id) })),
        sourceKey: toCanvasNodesSourceKey(nextDiagram, undefined, nextSelection),
        selectionKey: `${nextDiagram.id}:node:${lastId}`,
      });
      setEditingNodeId(undefined);
      onSelectElement(nextSelection);
    },
    clearEditingNode: () => {
      setEditingNodeId(undefined);
    },
    setCanvasNodes: (
      update: (currentNodes: readonly FlowCanvasElement[]) => readonly FlowCanvasElement[],
    ) => {
      setCanvasNodesState((currentState) => {
        const currentFlowNodes = resolveCanvasNodes(
          currentState,
          sourceNodes,
          sourceKey,
          selectionKey,
        );

        return {
          nodes: update([...groupAnchorNodes, ...currentFlowNodes]).filter((node) =>
            isFlowNode(node),
          ),
          sourceKey,
          selectionKey,
        };
      });
    },
  };
}

function isFlowNode(node: FlowCanvasElement): node is FlowCanvasNode {
  return node.type === "flow-node";
}

function toCanvasNodesSourceKey(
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
  return diagram.nodes
    .toSorted((left, right) => left.order - right.order)
    .map((node): FlowCanvasNode => ({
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
 * キャンバスに出すノードを決める。どのノードがあるかは、保存される図（sourceNodes）だけで決める。
 * React Flow の一覧（state.nodes）からは、選択・ドラッグ中の位置・大きさなど一時的な状態だけを引き継ぐ。
 * React Flow の一覧をもとにすると、図にないノードが残ったり、消えたノードが戻ったりする。
 */
function resolveCanvasNodes(
  state: CanvasNodesState,
  sourceNodes: readonly FlowCanvasNode[],
  sourceKey: string,
  selectionKey: string,
): readonly FlowCanvasNode[] {
  if (state.sourceKey === sourceKey) {
    const stateNodeById = new Map(state.nodes.map((node) => [node.id, node]));
    return sourceNodes.map((node) => stateNodeById.get(node.id) ?? node);
  }
  // 測った大きさを引き継ぐ。引き継がないと、大きさが変わらない箱は測り直されず、つながる線が消える。
  const measuredById = new Map(state.nodes.map((node) => [node.id, node.measured]));
  const keepsSelection = state.selectionKey === selectionKey;
  const selectedIds = new Set(
    state.nodes.flatMap((node) => (node.selected === true ? [node.id] : [])),
  );
  return sourceNodes.map((node) => ({
    ...node,
    measured: measuredById.get(node.id),
    selected: keepsSelection ? selectedIds.has(node.id) : node.selected,
  }));
}

/** C4 の要素は、グループの枠や自動整列で見積もる大きさと同じ大きさで描く。 */
function toCanvasNodeStyle(
  node: FlowchartDiagram["nodes"][number],
): { readonly height: number; readonly width: number } | undefined {
  return toC4NodeText(node) === undefined ? undefined : toFlowchartNodeSize(node);
}
