import { Background, ReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { t } from "../../../../shared/lib/i18n";
import { CanvasControls } from "../diagram-canvas/canvas-controls";
import { canvasViewProps } from "../diagram-canvas/canvas-view-props";
import { MindmapBranchNode } from "./mindmap-branch-node";
import { MindmapToolbar } from "./mindmap-toolbar";
import type { MindmapCanvasProps, MindmapEdge, MindmapNode } from "./mindmap-types";
import { useMindmapCanvas } from "./use-mindmap-canvas";
import "./mindmap-canvas.css";

const nodeTypes = { "mindmap-branch": MindmapBranchNode };

/** マインドマップのキャンバス。枝の位置は自動で決まり、手では動かせない。 */
export function MindmapCanvas(props: MindmapCanvasProps) {
  const canvas = useMindmapCanvas(props);
  const { canvasNodes, canvasRef } = canvas;
  return (
    <section
      ref={canvasRef}
      aria-label={t("マインドマップキャンバス")}
      className="canvas-panel mindmap-canvas"
      tabIndex={-1}
    >
      <ReactFlow<MindmapNode, MindmapEdge>
        edges={canvas.edges}
        {...canvasViewProps}
        nodeTypes={nodeTypes}
        nodes={canvasNodes.nodes}
        nodesConnectable={false}
        nodesDraggable={false}
        zoomOnDoubleClick={false}
        onInit={canvas.setInstance}
        onNodeClick={(event, node) => {
          // 複数選びのキーを押しているときは、React Flow の複数選びに任せる。
          if (event.shiftKey || event.metaKey || event.ctrlKey || node.data.writing !== undefined)
            return;
          props.onSelect({ id: node.id, type: "branch" });
        }}
        onNodesChange={canvasNodes.handleNodesChange}
        onPaneClick={props.onClearSelection}
        onSelectionEnd={() => canvasRef.current?.focus()}
      >
        <Background />
        <CanvasControls />
      </ReactFlow>
      <MindmapToolbar
        image={{
          layerRef: canvasRef,
          onBeforeCapture: props.onClearSelection,
          title: props.diagram.title,
        }}
        isEmpty={canvas.isEmpty}
        selectedCount={canvasNodes.selectedIds.length}
        targetId={canvas.targetId}
        onAddChild={canvas.addChild}
        onAddSibling={canvas.canAddSibling ? canvas.startSibling : undefined}
        onDelete={canvas.deleteSelection}
        onRename={canvas.startRename}
      />
    </section>
  );
}
