import {
  addClassDiagramMember,
  removeClassDiagramElements,
  removeClassDiagramMember,
  updateClassDiagramClass,
  updateClassDiagramMember,
  updateClassDiagramRelation,
  type ClassDiagramClass,
  type ClassDiagramMember,
  type ClassDiagramRelation,
} from "../../../../entities/flowchart";
import type { ClassCanvasEditor } from "./class-canvas-types";

/** クラスとメンバーと関係の中身を変える操作。キャンバスの中の入力欄とインスペクターで使う。 */
export type ClassDiagramCanvasActions = {
  readonly onAddMember: (classId: string, memberType: "attribute" | "method") => void;
  readonly onChangeClass: (
    classId: string,
    input: Partial<Pick<ClassDiagramClass, "name" | "stereotype">>,
  ) => void;
  readonly onChangeMember: (
    classId: string,
    memberId: string,
    input: Partial<
      Pick<ClassDiagramMember, "isAbstract" | "isStatic" | "name" | "type" | "visibility">
    >,
  ) => void;
  readonly onChangeRelation: (
    relationId: string,
    input: Partial<
      Pick<
        ClassDiagramRelation,
        "fromCardinality" | "fromClassId" | "label" | "toCardinality" | "toClassId" | "type"
      >
    >,
  ) => void;
  readonly onRemoveClass: (classId: string) => void;
  readonly onRemoveMember: (classId: string, memberId: string) => void;
  readonly onRemoveRelation: (relationId: string) => void;
};

/** どの操作も図への1回の編集（元に戻す1回分）にする。 */
export function toClassDiagramActions(onEdit: ClassCanvasEditor): ClassDiagramCanvasActions {
  const edit = (update: Parameters<ClassCanvasEditor>[0]) => {
    void onEdit(update);
  };
  return {
    onAddMember: (classId, memberType) => {
      edit((current) => addClassDiagramMember(current, { classId, memberType }));
    },
    onChangeClass: (classId, input) => {
      edit((current) => updateClassDiagramClass(current, { classId, ...input }));
    },
    onChangeMember: (classId, memberId, input) => {
      edit((current) => updateClassDiagramMember(current, { classId, memberId, ...input }));
    },
    onChangeRelation: (relationId, input) => {
      edit((current) => updateClassDiagramRelation(current, { relationId, ...input }));
    },
    onRemoveClass: (classId) => {
      edit((current) =>
        removeClassDiagramElements(current, { classIds: [classId], relationIds: [] }),
      );
    },
    onRemoveMember: (classId, memberId) => {
      edit((current) => removeClassDiagramMember(current, { classId, memberId }));
    },
    onRemoveRelation: (relationId) => {
      edit((current) =>
        removeClassDiagramElements(current, { classIds: [], relationIds: [relationId] }),
      );
    },
  };
}
