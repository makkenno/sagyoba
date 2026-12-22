import { t } from "../../../../shared/lib/i18n";
import { Background, ConnectionMode, ReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ErCanvasToolbar } from "./er-canvas-toolbar";
import type { ErCanvasNode, ErDiagramCanvasProps, ErRelationshipEdge } from "./er-canvas-types";
import { erEdgeTypes, erNodeTypes } from "./er-renderers";
import { useErDiagramCanvas } from "./use-er-diagram-canvas";
import { CanvasControls } from "../common/canvas-controls";
import { canvasViewProps } from "../common/canvas-view-props";

const connectionLineStyle = {
  stroke: "#0f766e",
  strokeDasharray: "6 4",
  strokeLinecap: "round",
  strokeWidth: 2.4,
} as const;

/**
 * ER 図のキャンバス。クラス図と同じく React Flow で描き、どのエンティティ・関係があるかは
 * 保存される図だけで決める。追加・削除・移動は図への編集で行う。
 */
export function ErDiagramCanvas(props: ErDiagramCanvasProps) {
  const canvas = useErDiagramCanvas(props);
  const { canvasNodes, canvasRef, keyboard } = canvas;

  return (
    <section
      ref={canvasRef}
      aria-label={t("ER 図キャンバス")}
      className="canvas-panel er-canvas-panel"
      {...keyboard.sectionProps}
    >
      <ReactFlow<ErCanvasNode, ErRelationshipEdge>
        connectionLineStyle={connectionLineStyle}
        connectionMode={ConnectionMode.Loose}
        // 削除は Delete キーの処理で図から行う。React Flow は null で削除キーを無効にする。
        // oxlint-disable-next-line unicorn/no-null
        deleteKeyCode={null}
        edgeTypes={erEdgeTypes}
        edges={canvas.edges}
        {...canvasViewProps}
        multiSelectionKeyCode={["Shift", "Meta", "Control"]}
        nodeTypes={erNodeTypes}
        nodes={canvasNodes.nodes}
        zoomOnDoubleClick={false}
        {...keyboard.reactFlowKeyCodes}
        onConnect={canvas.handleConnect}
        onConnectEnd={canvas.handleConnectEnd}
        onEdgeClick={(_, edge) => {
          canvas.selectRelationship(edge.id);
        }}
        onInit={canvas.setInstance}
        onNodeClick={(event, node) => {
          // 複数選びのキーを押しているときは、React Flow の複数選びに任せる。
          if (event.shiftKey || event.metaKey || event.ctrlKey) return;
          props.onSelect({ id: node.id, type: "entity" });
        }}
        onNodeDragStop={canvas.handleNodeDragStop}
        onNodesChange={canvasNodes.handleNodesChange}
        onPaneClick={canvas.handlePaneClick}
        onSelectionDragStop={(event, nodes) => {
          canvas.handleNodeDragStop(event, nodes[0], nodes);
        }}
        onSelectionEnd={() => canvasRef.current?.focus()}
      >
        <Background />
        <CanvasControls />
      </ReactFlow>
      <ErCanvasToolbar
        autoLayout={canvas.autoLayout}
        image={{
          layerRef: canvasRef,
          onBeforeCapture: props.onClearSelection,
          title: props.diagram.title,
        }}
        selectedCount={canvasNodes.selectedIds.length}
        onAddEntity={canvas.addEntityAtCenter}
        onAddRelationship={canvas.addRelationship}
      />
    </section>
  );
}
