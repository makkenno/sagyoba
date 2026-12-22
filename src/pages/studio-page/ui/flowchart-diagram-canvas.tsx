import type { useStudioFiles } from "../model/flowchart-editor/use-studio-files";
import type { toSelectedElementActions } from "../model/flowchart-editor/selected-element-actions";
import type { PaneSelection } from "../model/studio-tools/use-pane-selection";
import { FlowChangeHighlightContext } from "./flowchart-canvas/flow-change-highlight-context";
import { FlowchartCanvas } from "./flowchart-canvas/flowchart-canvas";

export type FlowchartDiagramCanvasProps = {
  readonly filesState: ReturnType<typeof useStudioFiles>;
  readonly selected: PaneSelection;
  readonly selection: ReturnType<typeof toSelectedElementActions>;
};

/** フローチャートのキャンバスを、編集と選択につなぐ。 */
export function FlowchartDiagramCanvas({
  filesState,
  selected,
  selection,
}: FlowchartDiagramCanvasProps) {
  return (
    <FlowChangeHighlightContext value={filesState.fileSync.highlight}>
      <FlowchartCanvas
        diagram={
          filesState.selectedStudioFile?.type === "flowchart"
            ? filesState.selectedStudioFile
            : undefined
        }
        groupActions={{
          onChangeGroupLabel: (groupId, label) => void filesState.updateGroupLabel(groupId, label),
          onGroupNodes: filesState.groupNodes,
          onMoveNodesToGroup: (nodeIds, groupId) =>
            void filesState.moveNodesToGroup(nodeIds, groupId),
          onRemoveNodesFromGroup: (nodeIds) => void filesState.removeNodesFromGroup(nodeIds),
          onSelectGroup: selected.selectGroup,
        }}
        selectedElement={selection.selectedElement}
        selectedGroupId={selected.selectedGroupId}
        onBeginNodeMove={filesState.beginNodeMove}
        onChangeEdgeLabel={(edgeId, label) => void filesState.updateEdgeLabel(edgeId, label)}
        onChangeNodeLabel={(nodeId, label) => void filesState.updateNodeLabel(nodeId, label)}
        onClearSelection={selection.clearSelection}
        onCommitNodePositions={(updates) => void filesState.commitNodePositions(updates)}
        onConnectElements={selection.connectElementsAndSelectEdge}
        onCreateNode={selection.createNodeAndSelect}
        onAutoLayout={filesState.autoLayout}
        onPasteNodes={filesState.pasteNodes}
        onRemoveEdge={selection.removeEdgeAndClearSelection}
        onRemoveElements={selection.removeElementsAndClearSelection}
        onSelectElement={selection.setSelectedElement}
        onSelectNodes={selected.selectNodes}
      />
    </FlowChangeHighlightContext>
  );
}
