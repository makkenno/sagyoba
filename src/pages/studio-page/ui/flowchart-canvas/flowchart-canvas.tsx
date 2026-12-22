import { t } from "../../../../shared/lib/i18n";
import {
  Background,
  ConnectionMode,
  ReactFlow,
  applyNodeChanges,
  type OnNodesChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type {
  FlowchartDiagram,
  FlowchartEdgeEndpoint,
  FlowchartPosition,
  SelectedElement,
} from "../../../../entities/flowchart";
import type { NodePositionUpdate } from "../../model/flowchart-editor/use-node-position-draft";
import type {
  FlowCanvasEdge,
  FlowCanvasElement,
  RemoveCanvasElementsInput,
} from "./flow-canvas-types";
import {
  canvasAriaLabels,
  canvasFitOptions,
  canvasMinZoom,
  CanvasControls,
  edgeTypes,
  FlowCanvasEditableContext,
  FlowConnectionLine,
  FlowGroupsOverlay,
  nodeTypes,
} from "./flow-renderers";
import { FlowchartCanvasControls } from "./flowchart-canvas-controls";
import type { PasteCanvasNodes } from "./use-canvas-clipboard";
import type { GroupCanvasActions } from "./use-canvas-groups";
import { useCanvasKeyboardScope, type CanvasKeyboardScope } from "./use-canvas-keyboard-scope";
import { useFlowchartCanvas } from "./use-flowchart-canvas";

const connectionLineStyle = {
  stroke: "#0f766e",
  strokeDasharray: "6 4",
  strokeLinecap: "round",
  strokeWidth: 2.4,
} as const;

const connectionLineContainerStyle = {
  zIndex: 1_100,
} as const;

export type FlowchartCanvasProps = {
  readonly diagram: FlowchartDiagram | undefined;
  /**
   * false にすると、ノードを動かすことだけができる。ツールバー、名前と線の編集、線をつなぐ操作、
   * グループの操作の欄、Delete キーでの削除を出さない。省略すると true（sagyoba のアプリ）。
   */
  readonly editable?: boolean;
  /** キー操作に反応する範囲。省略すると "window"（sagyoba のアプリ）。 */
  readonly keyboardScope?: CanvasKeyboardScope;
  readonly groupActions: GroupCanvasActions;
  readonly selectedElement: SelectedElement | undefined;
  readonly selectedGroupId: string | undefined;
  readonly onBeginNodeMove: () => void;
  readonly onChangeEdgeLabel: (edgeId: string, label: string) => void;
  readonly onChangeNodeLabel: (nodeId: string, label: string) => void;
  readonly onClearSelection: () => void;
  readonly onCommitNodePositions: (updates: readonly NodePositionUpdate[]) => void;
  readonly onConnectElements: (from: FlowchartEdgeEndpoint, to: FlowchartEdgeEndpoint) => void;
  readonly onCreateNode: (position?: FlowchartPosition) => void;
  readonly onAutoLayout?: () => Promise<FlowchartDiagram | undefined>;
  readonly onPasteNodes?: PasteCanvasNodes;
  readonly onRemoveEdge: (edgeId: string) => void;
  /** Delete キーで、選んだノードと矢印をまとめて削除する。 */
  readonly onRemoveElements: (input: RemoveCanvasElementsInput) => void;
  readonly onSelectElement: (element: SelectedElement) => void;
  /** 選んでいるノード（範囲選択を含む）が変わったとき。 */
  readonly onSelectNodes?: (nodeIds: readonly string[]) => void;
};

export function FlowchartCanvas({
  diagram,
  editable,
  keyboardScope,
  groupActions,
  onBeginNodeMove,
  onChangeEdgeLabel,
  onChangeNodeLabel,
  onClearSelection,
  onCommitNodePositions,
  onConnectElements,
  onCreateNode,
  onPasteNodes,
  onAutoLayout,
  onRemoveEdge,
  onRemoveElements,
  onSelectElement,
  onSelectNodes,
  selectedElement,
  selectedGroupId,
}: FlowchartCanvasProps) {
  if (diagram === undefined) {
    return (
      <section className="canvas-empty" aria-label={t("フローチャートキャンバス")}>
        {t("ファイルを作成または選択してください。")}
      </section>
    );
  }

  return (
    <FlowchartCanvasContent
      diagram={diagram}
      editable={editable}
      keyboardScope={keyboardScope}
      groupActions={groupActions}
      selectedElement={selectedElement}
      selectedGroupId={selectedGroupId}
      onBeginNodeMove={onBeginNodeMove}
      onChangeEdgeLabel={onChangeEdgeLabel}
      onChangeNodeLabel={onChangeNodeLabel}
      onClearSelection={onClearSelection}
      onCommitNodePositions={onCommitNodePositions}
      onConnectElements={onConnectElements}
      onCreateNode={onCreateNode}
      onPasteNodes={onPasteNodes}
      onAutoLayout={onAutoLayout}
      onRemoveEdge={onRemoveEdge}
      onRemoveElements={onRemoveElements}
      onSelectElement={onSelectElement}
      onSelectNodes={onSelectNodes}
    />
  );
}

function FlowchartCanvasContent(
  props: FlowchartCanvasProps & { readonly diagram: FlowchartDiagram },
) {
  const { diagram, editable = true, onSelectNodes, selectedElement } = props;
  const keyboard = useCanvasKeyboardScope(props.keyboardScope ?? "window");
  const canvas = useFlowchartCanvas({ ...props, canDelete: editable && keyboard.isActive });
  const { canvasNodes, setCanvasNodes, canvasEdges, canvasRef, groupDrop, groups } = canvas;

  return (
    <FlowCanvasEditableContext value={editable}>
      <section
        ref={canvasRef}
        className="canvas-panel"
        aria-label={t("フローチャートキャンバス")}
        {...keyboard.sectionProps}
      >
        <ReactFlow<FlowCanvasElement, FlowCanvasEdge>
          ariaLabelConfig={canvasAriaLabels}
          connectionMode={ConnectionMode.Loose}
          connectionLineContainerStyle={connectionLineContainerStyle}
          connectionLineComponent={FlowConnectionLine}
          connectionLineStyle={connectionLineStyle}
          fitView
          fitViewOptions={canvasFitOptions}
          minZoom={canvasMinZoom}
          // 削除は Delete キーの処理で図から行う。React Flow が自分の一覧だけから消すと、図とずれる。
          // React Flow は null で削除キーを無効にする。
          // oxlint-disable-next-line unicorn/no-null
          deleteKeyCode={null}
          multiSelectionKeyCode={["Shift", "Meta", "Control"]}
          nodesConnectable={editable}
          {...keyboard.reactFlowKeyCodes}
          key={diagram.id}
          edgeTypes={edgeTypes}
          edges={canvasEdges}
          nodeTypes={nodeTypes}
          nodes={canvasNodes}
          onConnect={canvas.handleConnect}
          onConnectEnd={canvas.handleConnectEnd}
          onEdgeClick={canvas.handleEdgeClick}
          onNodeClick={canvas.handleNodeClick}
          onNodeDrag={groupDrop.handleGroupNodeDrag}
          onNodeDragStart={groupDrop.handleGroupNodeDragStart}
          onNodeDragStop={groupDrop.handleGroupNodeDragStop}
          onSelectionDrag={groupDrop.handleSelectionDrag}
          onSelectionDragStart={groupDrop.handleSelectionDragStart}
          onSelectionDragStop={groupDrop.handleSelectionDragStop}
          onSelectionStart={groups.clearGroupSelection}
          onNodesChange={toTransientNodesChange(setCanvasNodes)}
          onInit={canvas.setReactFlowInstance}
          onPaneClick={canvas.handlePaneClick}
          onSelectionChange={({ nodes }) => {
            onSelectNodes?.(nodes.filter(({ type }) => type === "flow-node").map(({ id }) => id));
          }}
          onSelectionEnd={() => canvasRef.current?.focus()}
        >
          <FlowGroupsOverlay
            diagram={groupDrop.groupPreviewDiagram}
            dropTargetGroupId={editable ? groupDrop.dropTargetGroupId : undefined}
            editable={editable}
            editingGroupId={groups.editingGroupId}
            groupActions={groups.groupOverlayActions}
            selectedGroupId={groups.selectedGroupId}
          />
          <Background />
          <CanvasControls />
        </ReactFlow>
        {editable && (
          <FlowchartCanvasControls
            canvas={canvas}
            diagram={diagram}
            selectedElement={selectedElement}
          />
        )}
      </section>
    </FlowCanvasEditableContext>
  );
}

/** ノードの追加と削除は図だけで行う。React Flow からは選択や位置などの変化だけを受け取る。 */
function toTransientNodesChange(
  setCanvasNodes: (
    update: (currentNodes: readonly FlowCanvasElement[]) => readonly FlowCanvasElement[],
  ) => void,
): OnNodesChange<FlowCanvasElement> {
  return (changes) => {
    const transientChanges = changes.filter(
      (change) => change.type !== "add" && change.type !== "remove",
    );
    setCanvasNodes((currentNodes) => applyNodeChanges(transientChanges, [...currentNodes]));
  };
}
