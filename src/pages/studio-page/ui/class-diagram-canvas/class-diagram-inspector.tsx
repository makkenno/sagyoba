import { t } from "../../../../shared/lib/i18n";
import { Select, Stack } from "@mantine/core";
import type { ClassDiagramClass, TextDiagram } from "../../../../entities/flowchart";
import type { ClassDiagramSelection } from "../../model/studio-tools/element-selection";
import type { ClassCanvasEditor } from "./class-canvas-types";
import { toClassDiagramActions, type ClassDiagramCanvasActions } from "./class-diagram-actions";
import { ClassMemberInspector } from "./class-member-inspector";
import { ClassRelationEditor } from "./class-relation-editor";
import { CommitTextInput } from "../common/commit-text-input";
import { ElementHeading } from "../common/element-heading";

export type ClassDiagramInspectorProps = {
  readonly diagram: TextDiagram;
  readonly onClearSelection: () => void;
  readonly onEdit: ClassCanvasEditor;
  readonly selection: ClassDiagramSelection | undefined;
};

/** 選んだクラスか関係の欄。 */
export function ClassDiagramInspector({
  diagram,
  selection,
  onClearSelection,
  onEdit,
}: ClassDiagramInspectorProps) {
  const actions = toClassDiagramActions(onEdit);
  const model = diagram.classModel ?? { classes: [], relations: [] };
  const selectedClass =
    selection?.type === "class"
      ? model.classes.find((classItem) => classItem.id === selection.id)
      : undefined;
  const selectedRelation =
    selection?.type === "relation"
      ? model.relations.find((relation) => relation.id === selection.id)
      : undefined;

  if (selectedClass !== undefined) {
    return (
      <SelectedClassInspector
        actions={actions}
        classItem={selectedClass}
        onClearSelection={onClearSelection}
      />
    );
  }

  return (
    selectedRelation !== undefined && (
      <SelectedRelationInspector
        actions={actions}
        classes={model.classes}
        diagramId={diagram.id}
        relation={selectedRelation}
        onClearSelection={onClearSelection}
      />
    )
  );
}

function SelectedClassInspector({
  actions,
  classItem,
  onClearSelection,
}: {
  readonly actions: ClassDiagramCanvasActions;
  readonly classItem: NonNullable<TextDiagram["classModel"]>["classes"][number];
  readonly onClearSelection: () => void;
}) {
  const stereotype = classItem.stereotype ?? "class";

  return (
    <Stack className="inspector-section" gap="sm">
      <ElementHeading
        title={t("クラス")}
        onRemove={() => {
          onClearSelection();
          actions.onRemoveClass(classItem.id);
        }}
      />
      <CommitTextInput
        label={t("クラス名")}
        syncKey={`${classItem.id}-name`}
        value={classItem.name}
        onCommit={(name) => {
          actions.onChangeClass(classItem.id, { name });
        }}
      />
      <Select
        allowDeselect={false}
        data={classStereotypeOptions}
        label={t("種別")}
        value={stereotype}
        onChange={(nextStereotype) => {
          if (isClassStereotype(nextStereotype)) {
            actions.onChangeClass(classItem.id, { stereotype: nextStereotype });
          }
        }}
      />
      <ClassMemberInspector
        actions={actions}
        classId={classItem.id}
        memberType="attribute"
        members={classItem.attributes}
        title={stereotype === "enumeration" ? t("値") : t("属性")}
      />
      {stereotype === "enumeration" ? undefined : (
        <ClassMemberInspector
          actions={actions}
          classId={classItem.id}
          memberType="method"
          members={classItem.methods}
          title={t("メソッド")}
        />
      )}
    </Stack>
  );
}

function SelectedRelationInspector({
  actions,
  classes,
  diagramId,
  relation,
  onClearSelection,
}: {
  readonly actions: ClassDiagramCanvasActions;
  readonly classes: readonly NonNullable<TextDiagram["classModel"]>["classes"][number][];
  readonly diagramId: string;
  readonly onClearSelection: () => void;
  readonly relation: NonNullable<TextDiagram["classModel"]>["relations"][number];
}) {
  return (
    <Stack className="inspector-section" gap="sm">
      <ElementHeading
        title={t("関係")}
        onRemove={() => {
          onClearSelection();
          actions.onRemoveRelation(relation.id);
        }}
      />
      <ClassRelationEditor
        classOptions={classes.map((classItem) => ({
          label: classItem.name,
          value: classItem.id,
        }))}
        diagramId={diagramId}
        relation={relation}
        onChangeRelation={actions.onChangeRelation}
      />
    </Stack>
  );
}

const classStereotypeOptions = [
  { label: t("クラス"), value: "class" },
  { label: t("抽象クラス"), value: "abstract" },
  { label: t("インターフェース"), value: "interface" },
  { label: t("列挙型"), value: "enumeration" },
] as const;

function isClassStereotype(
  value: string | null,
): value is Exclude<ClassDiagramClass["stereotype"], undefined> {
  return (
    value === "abstract" || value === "class" || value === "enumeration" || value === "interface"
  );
}
