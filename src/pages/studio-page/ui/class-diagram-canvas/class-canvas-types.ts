import type { Edge, Node } from "@xyflow/react";
import type {
  ClassDiagramClass,
  ClassDiagramRelation,
  TextDiagram,
} from "../../../../entities/flowchart";
import type { TextDiagramEdit } from "../../model/flowchart-editor/use-text-diagram-history";
import type { ClassDiagramSelection } from "../../model/studio-tools/element-selection";
import type { CanvasKeyboardScope } from "../flowchart-canvas/use-canvas-keyboard-scope";
import type { ClassDiagramCanvasActions } from "./class-diagram-actions";

type ClassNodeData = Record<string, unknown> & {
  readonly actions: ClassDiagramCanvasActions;
  readonly classItem: ClassDiagramClass;
  /** false のときは、名前やメンバーの入力欄を出さない（埋め込みの図）。 */
  readonly editable: boolean;
  /** インスペクターに出している（主に選んでいる）クラス。キャンバスの中で名前とメンバーを書き換えられる。 */
  readonly isEditing: boolean;
};

export type ClassCanvasNode = Node<ClassNodeData, "class-node">;

type ClassRelationData = Record<string, unknown> & {
  readonly relation: ClassDiagramRelation;
  /** 同じ2つのクラスの間にほかの線があるとき、重ならないように中心線からずらす量。 */
  readonly parallelOffset: number;
  readonly onSelect: (relationId: string) => void;
};

export type ClassRelationEdge = Edge<ClassRelationData, "class-relation">;

/** キャンバスで主に選んでいるもの（インスペクターに出すもの）。 */
export type ClassCanvasSelection = ClassDiagramSelection | undefined;

/** 図を1回編集する（元に戻す1回分）。編集後の図を返す。 */
export type ClassCanvasEditor = (edit: TextDiagramEdit) => Promise<TextDiagram | undefined>;

export type ClassDiagramCanvasProps = {
  readonly diagram: TextDiagram;
  /**
   * false にすると、クラスを動かすことだけができる。ツールバー、名前やメンバーの編集、関係をつなぐ操作、
   * Delete キーでの削除を出さない。省略すると true（アプリ）。
   */
  readonly editable?: boolean;
  /** キー操作に反応する範囲。省略すると "window"（アプリ）。 */
  readonly keyboardScope?: CanvasKeyboardScope;
  readonly onClearSelection: () => void;
  readonly onEdit: ClassCanvasEditor;
  readonly onSelect: (selection: ClassDiagramSelection) => void;
  readonly selection: ClassCanvasSelection;
};
