import type { Connection, FinalConnectionState, ReactFlowInstance } from "@xyflow/react";
import { useState, type RefObject } from "react";
import { t } from "../../../../shared/lib/i18n";
import {
  addClassDiagramClass,
  addClassDiagramNamespace,
  addClassDiagramRelation,
  layoutClassDiagram,
  toClassNodeSize,
  type ClassDiagram,
  type TextDiagramPosition,
} from "../../../../entities/flowchart";
import {
  findDroppedNodes,
  roundPosition,
  usePaneDoubleClick,
} from "../diagram-canvas/canvas-pointer";
import type {
  ClassCanvasEdge,
  ClassCanvasNode,
  ClassDiagramCanvasProps,
} from "./class-canvas-types";
import { addNoteNearClass, attachNote, hasNote } from "./class-note-placement";
import { fitCanvas } from "../diagram-canvas/canvas-fit";
import { findCreatedId } from "../diagram-canvas/created-id";
import { useAutoLayout } from "../diagram-canvas/use-auto-layout";
import { useNewBoxPlace } from "../diagram-canvas/use-new-box-place";

type Instance = ReactFlowInstance<ClassCanvasNode, ClassCanvasEdge>;

/** クラス・関係・付箋・枠の追加、関係をつなぐ操作、自動整列。 */
export function useClassCanvasCommands(
  props: ClassDiagramCanvasProps,
  canvasRef: RefObject<HTMLElement | null>,
  onEditText: (id: string) => void,
) {
  const { onEdit } = props;
  const [instance, setInstance] = useState<Instance | undefined>();
  const autoLayout = useAutoLayout(
    () => onEdit(layoutClassDiagram),
    () => {
      fitCanvas(instance);
    },
  );
  const toFlowPosition = (point: TextDiagramPosition) => instance?.screenToFlowPosition(point);
  const selectCreated = (next: ClassDiagram | undefined, kind: CreatedKind) => {
    const created = findCreatedId(toItems(props.diagram, kind), toItems(next, kind));
    if (created !== undefined) props.onSelect({ id: created, type: kind });
    return created;
  };
  const findNewBoxPlace = useNewBoxPlace(instance, canvasRef, isNamespaceFrame);
  const addClassAt = (position: TextDiagramPosition | undefined) => {
    void onEdit((current) => addClassDiagramClass(current, { position })).then((next) => {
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
    /** 見えている範囲の真ん中に近い、空いた場所に足す。 */
    addClass: () => {
      addClassAt(findNewBoxPlace(editingClassSize));
    },
    /** クラスを選んでいればその隣に、選んでいなければ空いた場所に付箋を足し、すぐ文を書けるようにする。 */
    addNote: () => {
      const classId = findSelectedClassId(props);
      const freePlace = classId === undefined ? findNewBoxPlace(editingNoteSize) : undefined;
      void onEdit((current) => addNoteNearClass(current, classId, freePlace)).then((next) => {
        const created = selectCreated(next, "note");
        if (created !== undefined) onEditText(created);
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
      const dropped = findDroppedNodes(instance, event, state, isConnectable);
      if (dropped !== undefined) connectClasses(dropped.source, dropped.target);
    },
    handlePaneClick: usePaneDoubleClick((screenPoint) => {
      const point = toFlowPosition(screenPoint);
      if (props.editable !== false) addClassAt(point && toCenteredClassPosition(point));
    }, props.onClearSelection),
    setInstance,
    /** 選んだクラスを新しい枠で囲み、すぐ名前を書けるようにする。 */
    wrapClasses: (classIds: readonly string[]) => {
      void onEdit((current) =>
        addClassDiagramNamespace(current, { classIds, name: t("集約") }),
      ).then((next) => {
        const created = selectCreated(next, "namespace");
        if (created !== undefined) onEditText(created);
      });
    },
  };
}

/** 選んでいるクラス。選んだ後にファイルから消されたクラスは、選んでいないものとみなす。 */
function findSelectedClassId({ diagram, selection }: ClassDiagramCanvasProps): string | undefined {
  if (selection?.type !== "class") return undefined;
  return diagram.classModel.classes.find(({ id }) => id === selection.id)?.id;
}

const isNamespaceFrame = (node: ClassCanvasNode) => node.type === "class-namespace";
const isConnectable = (node: ClassCanvasNode) => !isNamespaceFrame(node);

type CreatedKind = "class" | "namespace" | "note" | "relation";

function toItems(diagram: ClassDiagram | undefined, kind: CreatedKind) {
  const model = diagram?.classModel;
  return {
    class: model?.classes,
    namespace: model?.namespaces,
    note: model?.notes,
    relation: model?.relations,
  }[kind];
}

const newClassSize = toClassNodeSize({
  attributes: [],
  id: "",
  methods: [],
  name: "Class",
  order: 0,
});

/** 足した直後のクラスの大きさ。選ばれて、名前とメンバーの入力欄が出ている分だけ大きい。 */
const editingClassSize = { height: 176, width: 220 };

/** 足した直後の付箋の大きさ。文の入力欄が出ている分だけ大きい。 */
const editingNoteSize = { height: 39, width: 207 };

/** 点が真ん中になる、新しいクラスの位置（左上）。 */
function toCenteredClassPosition(point: TextDiagramPosition) {
  const { height, width } = newClassSize;
  return roundPosition({ x: point.x - width / 2, y: point.y - height / 2 });
}
