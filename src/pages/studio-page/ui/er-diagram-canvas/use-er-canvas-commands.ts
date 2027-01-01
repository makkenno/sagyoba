import type { Connection, FinalConnectionState, ReactFlowInstance } from "@xyflow/react";
import { useState, type RefObject } from "react";
import {
  addErDiagramEntity,
  addErDiagramRelationship,
  layoutErDiagram,
  moveErDiagramEntities,
  toErEntitySize,
  type TextDiagramPosition,
} from "../../../../entities/flowchart";
import {
  findDroppedNodes,
  roundPosition,
  usePaneDoubleClick,
} from "../diagram-canvas/canvas-pointer";
import type { ErCanvasNode, ErDiagramCanvasProps, ErRelationshipEdge } from "./er-canvas-types";
import { fitCanvas } from "../diagram-canvas/canvas-fit";
import { findCreatedId } from "../diagram-canvas/created-id";
import { useAutoLayout } from "../diagram-canvas/use-auto-layout";
import { useNewBoxPlace } from "../diagram-canvas/use-new-box-place";

type Instance = ReactFlowInstance<ErCanvasNode, ErRelationshipEdge>;

/** エンティティ・関係の追加、関係をつなぐ操作、ドラッグした位置の保存、自動整列。 */
export function useErCanvasCommands(
  props: ErDiagramCanvasProps,
  canvasRef: RefObject<HTMLElement | null>,
) {
  const { onEdit } = props;
  const [instance, setInstance] = useState<Instance | undefined>();
  const autoLayout = useAutoLayout(
    () => onEdit(layoutErDiagram),
    () => {
      fitCanvas(instance);
    },
  );
  const findNewBoxPlace = useNewBoxPlace(instance, canvasRef);
  const addEntityAt = (position: TextDiagramPosition | undefined) => {
    void onEdit((current) => addErDiagramEntity(current, { position })).then((next) => {
      const id = findCreatedId(props.diagram.erModel.entities, next?.erModel.entities);
      if (id !== undefined) props.onSelect({ id, type: "entity" });
    });
  };
  const addRelationship = (fromEntityId: string | undefined, toEntityId?: string) => {
    void onEdit((current) =>
      addErDiagramRelationship(current, {
        fromEntityId,
        toCardinality: "zero-or-more",
        toEntityId,
      }),
    ).then((next) => {
      const id = findCreatedId(props.diagram.erModel.relationships, next?.erModel.relationships);
      if (id !== undefined) props.onSelect({ id, type: "relationship" });
    });
  };
  const connectEntities = ({ source, target }: Pick<Connection, "source" | "target">) => {
    if (source !== target) addRelationship(source, target);
  };

  return {
    /** 見えている範囲の真ん中に近い、空いた場所に足す。 */
    addEntity: () => {
      addEntityAt(findNewBoxPlace(newEntitySize));
    },
    addRelationship: () => {
      addRelationship(props.selection?.type === "entity" ? props.selection.id : undefined);
    },
    autoLayout,
    handleConnect: connectEntities,
    /** つなぐ点でなく箱の上で離しても、その箱につなぐ。 */
    handleConnectEnd: (event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      const dropped = findDroppedNodes(instance, event, state);
      if (dropped !== undefined) connectEntities(dropped);
    },
    /** ドラッグを離したら、動かしたエンティティの位置を1回の編集として保存する。 */
    handleNodeDragStop: (_: unknown, _node: unknown, nodes: readonly ErCanvasNode[]) => {
      const positions = new Map(nodes.map((node) => [node.id, roundPosition(node.position)]));
      void onEdit((current) => moveErDiagramEntities(current, positions));
    },
    handlePaneClick: usePaneDoubleClick((screenPoint) => {
      const point = instance?.screenToFlowPosition(screenPoint);
      addEntityAt(point && toCenteredEntityPosition(point));
    }, props.onClearSelection),
    setInstance,
  };
}

const newEntitySize = toErEntitySize({ attributes: [] });

/** 点が真ん中になる、新しいエンティティの位置（左上）。 */
function toCenteredEntityPosition(point: TextDiagramPosition) {
  const { height, width } = newEntitySize;
  return roundPosition({ x: point.x - width / 2, y: point.y - height / 2 });
}
