import { StateDiagramInspector } from "./state-diagram-canvas/state-diagram-inspector";
import type { StudioFile, TextDiagram } from "../../../entities/flowchart";
import type { StudioFilesState, StudioPane } from "../model/studio-tools/use-studio-pane";
import {
  toClassSelection,
  toErSelection,
  toStateSelection,
  type ElementSelection,
} from "../model/studio-tools/element-selection";
import { toSequenceSelectionItems } from "../model/studio-tools/sequence-selection";
import { ErDiagramInspector } from "./er-diagram-canvas/er-diagram-inspector";
import { FlowchartElementFields } from "./flowchart-element-fields";
import { SequenceInspector } from "./sequence-inspector";
import type { SequenceInspectorProps } from "./sequence-inspector-types";
import { ClassDiagramInspector } from "./class-diagram-canvas/class-diagram-inspector";

type ElementEditorFieldsProps = {
  readonly diagram: StudioFile;
  readonly pane: StudioPane;
};

/** 選んでいる要素の編集の欄。図の種類に合ったものを出す。 */
export function ElementEditorFields({
  diagram,
  pane: { filesState, selected, selection },
}: ElementEditorFieldsProps) {
  if (diagram.type === "flowchart") {
    return (
      <FlowchartElementFields
        diagram={diagram}
        filesState={filesState}
        selectedGroupId={selected.selectedGroupId}
        selection={selection}
      />
    );
  }

  if (diagram.type === "sequence") {
    const item = toSequenceSelectionItems(selected.sequenceSelection, diagram.id).at(0);
    return (
      item !== undefined && (
        <SequenceInspector
          {...toSequenceInspectorActions(filesState)}
          diagram={diagram}
          selection={item}
          onClearSelection={() => {
            selected.selectInSequence({ diagramId: diagram.id, items: [] });
          }}
        />
      )
    );
  }

  return (
    isTextDiagram(diagram) && (
      <TextDiagramInspector
        diagram={diagram}
        selection={selected.elementSelection}
        onClearSelection={selected.clearElementSelection}
        onEdit={filesState.applyTextDiagramEdit}
      />
    )
  );
}

function toSequenceInspectorActions(
  filesState: StudioFilesState,
): Omit<SequenceInspectorProps, "diagram" | "onClearSelection" | "selection"> {
  return {
    onAddActivation: (participantId) =>
      void filesState.addSequenceExtension("activation", participantId),
    onChangeMessage: (messageId, input) => void filesState.updateSequenceMessage(messageId, input),
    onChangeParticipantKind: (participantId, kind) =>
      void filesState.changeSequenceParticipantKind(participantId, kind),
    onChangeParticipantLabel: (participantId, label) =>
      void filesState.updateSequenceParticipantLabel(participantId, label),
    onChangeSequenceExtension: (extensionId, input) =>
      void filesState.updateSequenceExtension(extensionId, input),
    onRemoveMessage: (messageId) => void filesState.removeSequenceMessage(messageId),
    onRemoveParticipant: (participantId) =>
      void filesState.removeSequenceParticipant(participantId),
    onRemoveSequenceExtension: (extensionId) =>
      void filesState.removeSequenceExtension(extensionId),
  };
}

function isTextDiagram(diagram: StudioFile): diagram is TextDiagram {
  return diagram.type === "class" || diagram.type === "er" || diagram.type === "state";
}

/** クラス図・ER 図・状態遷移図の欄。編集はどれも図への編集（applyTextDiagramEdit）で行う。 */
function TextDiagramInspector({
  selection,
  ...common
}: {
  readonly diagram: TextDiagram;
  readonly onClearSelection: () => void;
  readonly onEdit: StudioFilesState["applyTextDiagramEdit"];
  readonly selection: ElementSelection | undefined;
}) {
  if (common.diagram.type === "class") {
    return <ClassDiagramInspector {...common} selection={toClassSelection(selection)} />;
  }
  if (common.diagram.type === "state") {
    return <StateDiagramInspector {...common} selection={toStateSelection(selection)} />;
  }
  return <ErDiagramInspector {...common} selection={toErSelection(selection)} />;
}
