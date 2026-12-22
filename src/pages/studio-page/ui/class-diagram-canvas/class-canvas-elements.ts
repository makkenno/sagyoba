import { t } from "../../../../shared/lib/i18n";
import { toClassPosition, type ClassDiagramModel } from "../../../../entities/flowchart";
import { toParallelEdgeOffsets } from "../flowchart-canvas/flow-edge-routing";
import type { ClassDiagramCanvasActions } from "./class-diagram-actions";
import type {
  ClassCanvasNode,
  ClassCanvasSelection,
  ClassRelationEdge,
} from "./class-canvas-types";

/** 関係の線は、クラスの箱より奥に描く。 */
const relationZIndex = 0;
const classZIndex = 10;

type ClassCanvasNodesInput = {
  readonly actions: ClassDiagramCanvasActions;
  readonly editable: boolean;
  readonly model: ClassDiagramModel;
  readonly selection: ClassCanvasSelection;
};

/**
 * 保存される図から、キャンバスに出すクラスの箱を作る。どのクラスがあるかは、この図だけで決める。
 * 箱の大きさは中身で決まるため、React Flow に測らせる。
 */
export function toClassCanvasNodes(input: ClassCanvasNodesInput): ClassCanvasNode[] {
  return input.model.classes
    .toSorted((left, right) => left.order - right.order)
    .map((classItem) => {
      const selected = input.selection?.type === "class" && input.selection.id === classItem.id;
      return {
        ariaLabel: t("{0} クラス", classItem.name),
        data: {
          actions: input.actions,
          classItem,
          editable: input.editable,
          isEditing: input.editable && selected,
        },
        id: classItem.id,
        position: toClassPosition(classItem),
        selected,
        type: "class-node",
        zIndex: classZIndex,
      };
    });
}

/** 保存される図の関係から、キャンバスに出す線を作る。道筋は線の部品が箱の位置から決める。 */
export function toClassRelationEdges({
  model,
  onSelect,
  selection,
}: {
  readonly model: ClassDiagramModel;
  readonly onSelect: (relationId: string) => void;
  readonly selection: ClassCanvasSelection;
}): ClassRelationEdge[] {
  const classIds = new Set(model.classes.map((classItem) => classItem.id));
  const relations = model.relations
    .toSorted((left, right) => left.order - right.order)
    .filter((relation) => classIds.has(relation.fromClassId) && classIds.has(relation.toClassId));
  const offsets = toParallelEdgeOffsets(
    relations.map((relation) => ({
      id: relation.id,
      source: relation.fromClassId,
      target: relation.toClassId,
    })),
  );
  return relations.map((relation) => {
    const selected = selection?.type === "relation" && selection.id === relation.id;
    return {
      data: { onSelect, parallelOffset: offsets.get(relation.id) ?? 0, relation },
      id: relation.id,
      selected,
      source: relation.fromClassId,
      target: relation.toClassId,
      type: "class-relation",
      zIndex: selected ? relationZIndex + 1 : relationZIndex,
    };
  });
}
