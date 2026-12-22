import type { NodeChange } from "@xyflow/react";
import { useState } from "react";
import type { TextDiagramPosition } from "../../../../entities/flowchart";
import { toStateCanvasNodes, type StateCanvasNodesInput } from "./state-canvas-nodes";
import type { StateCanvasElement, StateCanvasSelection } from "./state-canvas-types";

/**
 * React Flow から受け取る一時的な状態。どの状態があるかは保存される図だけで決め、
 * ここには選択とドラッグ中の位置だけを持つ。
 */
type TransientNodes = {
  /** ドラッグ中の位置。図が保存し直されたら（diagramKey が変わったら）使わない。 */
  readonly diagramKey: string;
  readonly positions: ReadonlyMap<string, TextDiagramPosition>;
  /** 範囲選択や Shift クリックで選んだ状態。主に選んでいるものが変わったら使わない。 */
  readonly selectedIds: ReadonlySet<string> | undefined;
  readonly selectionKey: string;
};

type UseStateCanvasNodesInput = Omit<
  StateCanvasNodesInput,
  "editingStateId" | "onBeginEdit" | "onCancelEdit"
> & {
  readonly diagramKey: string;
};

export function useStateCanvasNodes(input: UseStateCanvasNodesInput) {
  const [editingStateId, setEditingStateId] = useState<string | undefined>();
  const selectionKey = toSelectionKey(input.selection);
  const [transient, setTransient] = useState<TransientNodes>({
    diagramKey: input.diagramKey,
    positions: new Map(),
    selectedIds: undefined,
    selectionKey,
  });
  const sourceNodes = toStateCanvasNodes({
    ...input,
    editingStateId,
    onBeginEdit: setEditingStateId,
    onCancelEdit: () => {
      setEditingStateId(undefined);
    },
    onCommitLabel: (stateId, label) => {
      setEditingStateId(undefined);
      input.onCommitLabel(stateId, label);
    },
  });
  const nodes = mergeTransient(sourceNodes, transient, input.diagramKey, selectionKey);
  const selectedStateIds = nodes.flatMap((node) =>
    node.type === "state-node" && node.selected === true ? [node.id] : [],
  );

  return {
    editingStateId,
    handleNodesChange: (changes: readonly NodeChange<StateCanvasElement>[]) => {
      setTransient((current) =>
        applyTransientChanges(
          resolveTransient(current, input.diagramKey, selectionKey),
          changes,
          nodes,
        ),
      );
    },
    nodes,
    /** 貼り付けや複合状態の作成のあと、指定した状態を選んだ状態にする。 */
    selectStates: (stateIds: readonly string[], nextSelection: StateCanvasSelection) => {
      setTransient((current) => ({
        ...current,
        selectedIds: new Set(stateIds),
        selectionKey: toSelectionKey(nextSelection),
      }));
    },
    selectedStateIds,
    setEditingStateId,
  };
}

function toSelectionKey(selection: StateCanvasSelection): string {
  return `${selection?.type ?? ""}:${selection?.id ?? ""}`;
}

function resolveTransient(
  transient: TransientNodes,
  diagramKey: string,
  selectionKey: string,
): TransientNodes {
  return {
    diagramKey,
    positions: transient.diagramKey === diagramKey ? transient.positions : new Map(),
    selectedIds: transient.selectionKey === selectionKey ? transient.selectedIds : undefined,
    selectionKey,
  };
}

function mergeTransient(
  sourceNodes: readonly StateCanvasElement[],
  transient: TransientNodes,
  diagramKey: string,
  selectionKey: string,
): StateCanvasElement[] {
  const current = resolveTransient(transient, diagramKey, selectionKey);
  return sourceNodes.map((node) => {
    if (node.type !== "state-node") return node;
    const position = current.positions.get(node.id) ?? node.position;
    const selected =
      current.selectedIds === undefined ? node.selected : current.selectedIds.has(node.id);
    return { ...node, position, selected };
  });
}

function applyTransientChanges(
  transient: TransientNodes,
  changes: readonly NodeChange<StateCanvasElement>[],
  nodes: readonly StateCanvasElement[],
): TransientNodes {
  const positions = new Map(transient.positions);
  const selectedIds = new Set(
    transient.selectedIds ??
      nodes.flatMap((node) =>
        node.type === "state-node" && node.selected === true ? [node.id] : [],
      ),
  );
  let selectionChanged = false;
  for (const change of changes) {
    if (change.type === "position" && change.position !== undefined) {
      positions.set(change.id, change.position);
    }
    if (change.type === "select") {
      selectionChanged = true;
      if (change.selected) selectedIds.add(change.id);
      else selectedIds.delete(change.id);
    }
  }
  return {
    ...transient,
    positions,
    selectedIds: selectionChanged ? selectedIds : transient.selectedIds,
  };
}
