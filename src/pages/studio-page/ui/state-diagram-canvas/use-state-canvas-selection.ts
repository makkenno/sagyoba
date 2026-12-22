import type { RefObject } from "react";
import type { StateDiagramModel } from "../../../../entities/flowchart";
import type { StateDiagramCanvasProps } from "./state-canvas-types";
import type { useStateCanvasNodes } from "./use-state-canvas-nodes";
import { useStateClipboard } from "./use-state-clipboard";
import { useStateSelectionActions } from "./use-state-selection-actions";
import { useStateShortcuts } from "./use-state-shortcuts";

/** 選んだ状態に対する操作（複合状態にする・移す・削除・コピー・貼り付け）と、そのキー操作。 */
export function useStateCanvasSelection({
  canvasNodes,
  canvasRef,
  model,
  props,
  showNotice,
}: {
  readonly canvasNodes: ReturnType<typeof useStateCanvasNodes>;
  readonly canvasRef: RefObject<HTMLElement | null>;
  readonly model: StateDiagramModel;
  readonly props: StateDiagramCanvasProps;
  readonly showNotice: (message: string) => void;
}) {
  const onSelect: Parameters<typeof useStateClipboard>[0]["onSelect"] = (selection) => {
    if (selection === undefined) props.onClearSelection();
    else props.onSelect(selection);
  };
  const selectionActions = useStateSelectionActions({
    model,
    onClearSelection: props.onClearSelection,
    onEdit: props.onEdit,
    onSelect,
    selectStates: canvasNodes.selectStates,
    selectedStateIds: canvasNodes.selectedStateIds,
    selection: props.selection,
    setEditingStateId: canvasNodes.setEditingStateId,
    showNotice,
  });
  const clipboard = useStateClipboard({
    diagram: props.diagram,
    onEdit: props.onEdit,
    onSelect,
    selectStates: canvasNodes.selectStates,
    selectedStateIds: selectionActions.selectedStateIds,
  });

  useStateShortcuts(canvasRef, {
    canCopy: selectionActions.selectedStateIds.length > 0,
    canGroup: selectionActions.selectedStateIds.length > 0,
    canPaste: clipboard.canPaste,
    copy: clipboard.copy,
    deleteSelection: selectionActions.deleteSelection,
    group: selectionActions.groupSelection,
    paste: clipboard.paste,
  });

  return { clipboard, selectionActions };
}
