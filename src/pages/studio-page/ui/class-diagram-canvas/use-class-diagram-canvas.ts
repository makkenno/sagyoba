import { useRef } from "react";
import { removeClassDiagramElements, type ClassDiagramModel } from "../../../../entities/flowchart";
import { useDeleteSelectionShortcut } from "../../model/flowchart-editor/use-delete-selection-shortcut";
import { useCanvasKeyboardScope } from "../flowchart-canvas/use-canvas-keyboard-scope";
import { toClassCanvasNodes, toClassRelationEdges } from "./class-canvas-elements";
import type { ClassDiagramCanvasProps } from "./class-canvas-types";
import { toClassDiagramActions } from "./class-diagram-actions";
import { useClassCanvasCommands } from "./use-class-canvas-commands";
import { useTransientNodes } from "../common/use-transient-nodes";

const emptyModel: ClassDiagramModel = { classes: [], relations: [] };

export function useClassDiagramCanvas(props: ClassDiagramCanvasProps) {
  const { diagram, onEdit } = props;
  const editable = props.editable !== false;
  const model = diagram.classModel ?? emptyModel;
  const canvasRef = useRef<HTMLElement>(null);
  const keyboard = useCanvasKeyboardScope(props.keyboardScope ?? "window");
  const commands = useClassCanvasCommands(props, canvasRef);
  const canvasNodes = useTransientNodes({
    diagramKey: `${diagram.id}:${diagram.updatedAt}`,
    nodes: toClassCanvasNodes({
      actions: toClassDiagramActions(onEdit),
      editable,
      model,
      selection: props.selection,
    }),
    selection: props.selection,
  });
  const selectRelation = (relationId: string) => {
    props.onSelect({ id: relationId, type: "relation" });
  };

  useDeleteSelectionShortcut({
    enabled: editable && keyboard.isActive,
    onDeleteSelection: () => {
      const classIds = canvasNodes.selectedIds;
      const relationIds = props.selection?.type === "relation" ? [props.selection.id] : [];
      if (classIds.length === 0 && relationIds.length === 0) return;
      props.onClearSelection();
      void onEdit((current) => removeClassDiagramElements(current, { classIds, relationIds }));
    },
  });

  return {
    ...commands,
    canvasNodes,
    canvasRef,
    edges: toClassRelationEdges({ model, onSelect: selectRelation, selection: props.selection }),
    editable,
    keyboard,
    selectRelation,
  };
}
