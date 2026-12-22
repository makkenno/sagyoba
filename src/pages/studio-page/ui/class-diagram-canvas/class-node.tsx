import { findActivePane } from "../common/active-pane";
import { t } from "../../../../shared/lib/i18n";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { ClassDiagramClass } from "../../../../entities/flowchart";
import { handleInlineInputKeyDown } from "../common/inline-input-keyboard";
import type { ClassCanvasNode } from "./class-canvas-types";
import type { ClassDiagramCanvasActions } from "./class-diagram-actions";
import { ClassInlineMemberSection } from "./class-inline-member-list";
import { ClassMemberSection } from "./class-member-list";

/** 関係をつなぐ点。どの辺からでも引けるよう、4辺に置く。線の向きは箱の位置から決め直す。 */
const handleSides = [
  { id: "top", position: Position.Top },
  { id: "right", position: Position.Right },
  { id: "bottom", position: Position.Bottom },
  { id: "left", position: Position.Left },
] as const;

/**
 * クラスの箱。主に選んでいるクラスは、その場で名前とメンバーを書き換えられる（入力欄の上ではドラッグしない）。
 * ダブルクリックすると、選んで名前の入力欄に移る。
 */
export function ClassNode({ data, dragging, id, selected }: NodeProps<ClassCanvasNode>) {
  const { actions, classItem, editable, isEditing } = data;
  const stereotype = classItem.stereotype ?? "class";
  const attributeTitle = stereotype === "enumeration" ? t("値") : t("属性");

  return (
    <div
      className={toClassNodeClassName(dragging, selected)}
      data-class-id={id}
      onDoubleClick={() => {
        if (editable) focusClassName(id);
      }}
    >
      {/* React Flow は、つなぐ点のないノードには線を描かないので、動かすだけの図でも（見えない）点を置く。 */}
      {handleSides.map((side) => (
        <Handle
          key={side.id}
          className={editable ? "class-handle" : "class-handle is-hidden"}
          id={side.id}
          isConnectable={editable}
          position={side.position}
          type="source"
        />
      ))}
      <header className="class-diagram-card-header">
        {stereotype === "class" ? undefined : (
          <span className="class-diagram-stereotype">{`<<${stereotype}>>`}</span>
        )}
        {isEditing ? (
          <ClassNameInput actions={actions} classItem={classItem} />
        ) : (
          <strong className="class-diagram-name">{classItem.name}</strong>
        )}
      </header>
      <MemberSection
        actions={actions}
        classId={id}
        isEditing={isEditing}
        memberType="attribute"
        members={classItem.attributes}
        title={attributeTitle}
      />
      {stereotype === "enumeration" ? undefined : (
        <MemberSection
          actions={actions}
          classId={id}
          isEditing={isEditing}
          memberType="method"
          members={classItem.methods}
          title={t("メソッド")}
        />
      )}
    </div>
  );
}

function ClassNameInput({
  actions,
  classItem,
}: {
  readonly actions: ClassDiagramCanvasActions;
  readonly classItem: ClassDiagramClass;
}) {
  return (
    <input
      aria-label={t("クラス名")}
      className="class-diagram-inline-name-input nodrag nopan"
      defaultValue={classItem.name}
      key={`${classItem.id}-${classItem.name}`}
      onBlur={(event) => {
        const name = event.currentTarget.value.trim();
        if (name !== "" && name !== classItem.name) actions.onChangeClass(classItem.id, { name });
        else event.currentTarget.value = classItem.name;
      }}
      onKeyDown={handleInlineInputKeyDown}
    />
  );
}

function MemberSection(props: {
  readonly actions: ClassDiagramCanvasActions;
  readonly classId: string;
  readonly isEditing: boolean;
  readonly memberType: "attribute" | "method";
  readonly members: ClassDiagramClass["attributes"];
  readonly title: string;
}) {
  if (props.isEditing) return <ClassInlineMemberSection {...props} />;
  return (
    <ClassMemberSection memberType={props.memberType} members={props.members} title={props.title} />
  );
}

function toClassNodeClassName(dragging: boolean | undefined, selected: boolean | undefined) {
  return [
    "class-node",
    selected === true ? "is-selected" : "",
    dragging === true ? "is-dragging" : "",
  ]
    .filter((className) => className !== "")
    .join(" ");
}

/** 選んだあと、入力欄が出てから名前の入力欄に移る。 */
function focusClassName(classId: string) {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const input = findActivePane()
        .querySelector(`[data-class-id="${CSS.escape(classId)}"]`)
        ?.querySelector<HTMLInputElement>(".class-diagram-inline-name-input");
      input?.focus();
      input?.select();
    });
  });
}
