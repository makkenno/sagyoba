import type { Connection, FinalConnectionState, ReactFlowInstance } from "@xyflow/react";
import { useState, type RefObject } from "react";
import {
  addClassDiagramClass,
  addClassDiagramRelation,
  layoutClassDiagram,
  moveClassDiagramElements,
  toClassNodeSize,
  type TextDiagram,
  type TextDiagramPosition,
} from "../../../../entities/flowchart";
import {
  findNodeAt,
  roundPosition,
  toElementCenter,
  toEventPoint,
  usePaneDoubleClick,
  waitForFrame,
} from "../common/canvas-pointer";
import type {
  ClassCanvasEdge,
  ClassCanvasNode,
  ClassDiagramCanvasProps,
} from "./class-canvas-types";
import { addNoteNearClass, attachNote, hasNote } from "./class-note-placement";
import { fitCanvas } from "../common/canvas-fit";

type Instance = ReactFlowInstance<ClassCanvasNode, ClassCanvasEdge>;

/** クラス・関係・付箋の追加、関係をつなぐ操作、ドラッグした位置の保存、自動整列。 */
export function useClassCanvasCommands(
  props: ClassDiagramCanvasProps,
  canvasRef: RefObject<HTMLElement | null>,
  onEditNote: (noteId: string) => void,
) {
  const { onEdit } = props;
  const [instance, setInstance] = useState<Instance | undefined>();
  const autoLayout = useAutoLayout(onEdit, instance);
  const toFlowPosition = (point: TextDiagramPosition) => instance?.screenToFlowPosition(point);
  const selectCreated = (next: TextDiagram | undefined, kind: CreatedKind) => {
    const created = findCreatedId(props.diagram, next, kind);
    if (created !== undefined) props.onSelect({ id: created, type: kind });
    return created;
  };
  const addClassAt = (point: TextDiagramPosition | undefined) => {
    void onEdit((current) => addClassAtPoint(current, point)).then((next) => {
      selectCreated(next, "class");
    });
  };
  const connectClasses = (fromClassId: string, toClassId: string) => {
    if (fromClassId === toClassId) return;
    if (hasNote(props.diagram, [fromClassId, toClassId])) {
      void onEdit((current) => attachNote(current, fromClassId, toClassId));
      return;
    }
    void onEdit((current) =>
      addClassDiagramRelation(current, { fromClassId, toClassId, type: "association" }),
    ).then((next) => {
      selectCreated(next, "relation");
    });
  };

  return {
    addClassAtCenter: () => {
      addClassAt(toFlowPosition(toElementCenter(canvasRef.current)));
    },
    /** クラスを選んでいればその隣に、選んでいなければ画面の真ん中に付箋を足し、すぐ文を書けるようにする。 */
    addNote: () => {
      const classId = props.selection?.type === "class" ? props.selection.id : undefined;
      const center = toFlowPosition(toElementCenter(canvasRef.current)) ?? { x: 0, y: 0 };
      void onEdit((current) => addNoteNearClass(current, classId, center)).then((next) => {
        const created = selectCreated(next, "note");
        if (created !== undefined) onEditNote(created);
      });
    },
    addRelation: () => {
      const fromClassId = props.selection?.type === "class" ? props.selection.id : undefined;
      void onEdit((current) =>
        addClassDiagramRelation(current, { fromClassId, type: "association" }),
      ).then((next) => {
        selectCreated(next, "relation");
      });
    },
    autoLayout,
    handleConnect: (connection: Connection) => {
      connectClasses(connection.source, connection.target);
    },
    /** つなぐ点でなく箱の上で離しても、その箱につなぐ。 */
    handleConnectEnd: (event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      if (state.isValid === true || state.fromNode === null || instance === undefined) return;
      const point = toEventPoint(event);
      const flowPoint = point === undefined ? undefined : instance.screenToFlowPosition(point);
      const target = flowPoint === undefined ? undefined : findNodeAt(instance, flowPoint);
      if (target !== undefined) connectClasses(state.fromNode.id, target);
    },
    /** ドラッグを離したら、動かしたクラスと付箋の位置を1回の編集として保存する。 */
    handleNodeDragStop: (_: unknown, _node: unknown, nodes: readonly ClassCanvasNode[]) => {
      const positions = new Map(nodes.map((node) => [node.id, roundPosition(node.position)]));
      void onEdit((current) => moveClassDiagramElements(current, positions));
    },
    handlePaneClick: usePaneDoubleClick((point) => {
      if (props.editable !== false) addClassAt(toFlowPosition(point));
    }, props.onClearSelection),
    setInstance,
  };
}

function useAutoLayout(onEdit: ClassDiagramCanvasProps["onEdit"], instance: Instance | undefined) {
  const [isArranging, setIsArranging] = useState(false);
  return {
    arrange: () => {
      setIsArranging(true);
      void onEdit(layoutClassDiagram)
        .then(waitForFrame)
        .then(() => {
          fitCanvas(instance);
        })
        .finally(() => {
          setIsArranging(false);
        });
    },
    busy: isArranging,
  };
}

type CreatedKind = "class" | "note" | "relation";

function findCreatedId(
  before: TextDiagram,
  after: TextDiagram | undefined,
  kind: CreatedKind,
): string | undefined {
  const toIds = (diagram: TextDiagram | undefined) => {
    const model = diagram?.classModel;
    const items = { class: model?.classes, note: model?.notes, relation: model?.relations }[kind];
    return (items ?? []).map((item) => item.id);
  };
  const previous = new Set(toIds(before));
  return toIds(after).find((id) => !previous.has(id));
}

/** 点の場所を真ん中にしてクラスを足す。 */
function addClassAtPoint(diagram: TextDiagram, point: TextDiagramPosition | undefined) {
  if (point === undefined) return addClassDiagramClass(diagram);
  const size = toClassNodeSize({ attributes: [], id: "", methods: [], name: "Class", order: 0 });
  return addClassDiagramClass(diagram, {
    position: roundPosition({ x: point.x - size.width / 2, y: point.y - size.height / 2 }),
  });
}
