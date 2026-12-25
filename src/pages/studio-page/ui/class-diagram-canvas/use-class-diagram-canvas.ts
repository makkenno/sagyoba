import { useRef, useState } from "react";
import { removeClassDiagramElements, type ClassDiagramModel } from "../../../../entities/flowchart";
import { useDeleteSelectionShortcut } from "../../model/flowchart-editor/use-delete-selection-shortcut";
import { useCanvasKeyboardScope } from "../flowchart-canvas/use-canvas-keyboard-scope";
import {
  toClassCanvasNodes,
  toClassNoteLinkEdges,
  toClassNoteNodes,
  toClassRelationEdges,
} from "./class-canvas-elements";
import type {
  ClassCanvasEdge,
  ClassCanvasNode,
  ClassDiagramCanvasProps,
} from "./class-canvas-types";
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
  const [editingNoteId, setEditingNoteId] = useState<string>();
  const commands = useClassCanvasCommands(props, canvasRef, setEditingNoteId);
  const nodesInput = {
    actions: toClassDiagramActions(onEdit),
    editable,
    model,
    selection: props.selection,
  };
  const canvasNodes = useTransientNodes<ClassCanvasNode>({
    diagramKey: `${diagram.id}:${diagram.updatedAt}`,
    nodes: [
      ...toClassCanvasNodes(nodesInput),
      ...toClassNoteNodes({
        ...nodesInput,
        editing: { noteId: editingNoteId, onChange: setEditingNoteId },
      }),
    ],
    selection: props.selection,
  });
  const selectRelation = (relationId: string) => {
    props.onSelect({ id: relationId, type: "relation" });
  };

  useDeleteSelectionShortcut({
    enabled: editable && keyboard.isActive,
    onDeleteSelection: () => {
      // クラスと付箋の ID は重ならないので、選んだものをどちらにも渡す。
      const selectedIds = canvasNodes.selectedIds;
      const relationIds = props.selection?.type === "relation" ? [props.selection.id] : [];
      if (selectedIds.length === 0 && relationIds.length === 0) return;
      props.onClearSelection();
      void onEdit((current) =>
        removeClassDiagramElements(current, {
          classIds: selectedIds,
          noteIds: selectedIds,
          relationIds,
        }),
      );
    },
  });

  const edges: ClassCanvasEdge[] = [
    ...toClassRelationEdges({ model, onSelect: selectRelation, selection: props.selection }),
    ...toClassNoteLinkEdges(model),
  ];

  return {
    ...commands,
    canvasNodes,
    canvasRef,
    edges,
    editable,
    keyboard,
  };
}
