import { MantineProvider } from "@mantine/core";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { useDiagramEditor } from "../../model/flowchart-editor/use-diagram-editor";
import { noopGroupActions } from "./flow-canvas-test-actions";
import { FlowchartCanvas } from "./flowchart-canvas";
import { sampleFlowchart } from "./sample-flowchart-fixture";
import "@mantine/core/styles.css";
import "../studio-page.css";

/** React Flow がダブルクリックで拡大する動き（250ミリ秒）が、終わるまでの時間。 */
const zoomAnimationMs = 500;

it("adds a node by double-clicking an empty place without moving or zooming the view", async () => {
  const canvas = await renderCanvas({ editable: true });
  try {
    const before = canvas.readViewport();
    await canvas.doubleClickEmptyPlace();
    await expect.poll(canvas.countNodes).toBe(sampleFlowchart.nodes.length + 1);
    await waitForZoomAnimation();
    expect(canvas.readViewport()).toBe(before);
    expect(canvas.countNodes()).toBe(sampleFlowchart.nodes.length + 1);
  } finally {
    canvas.cleanUp();
  }
});

it("still zooms by double-clicking when the diagram is read-only", async () => {
  const canvas = await renderCanvas({ editable: false });
  try {
    const before = canvas.readViewport();
    await canvas.doubleClickEmptyPlace();
    await expect.poll(canvas.readViewport).not.toBe(before);
  } finally {
    canvas.cleanUp();
  }
});

async function renderCanvas({ editable }: { readonly editable: boolean }) {
  await page.viewport(1200, 900);
  const container = document.createElement("div");
  container.style.cssText = "height:720px;width:1100px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <DoubleClickHarness editable={editable} />
    </MantineProvider>,
  );
  const countNodes = () => container.querySelectorAll(".react-flow__node-flow-node").length;
  const readViewport = () =>
    container.querySelector<HTMLElement>(".react-flow__viewport")?.style.transform;
  await expect.poll(countNodes).toBe(sampleFlowchart.nodes.length);
  // はじめに図の全体を画面に収める動きが、終わってから確かめる。
  await waitForZoomAnimation();
  return {
    cleanUp: () => {
      root.unmount();
      container.remove();
    },
    countNodes,
    doubleClickEmptyPlace: async () => {
      const pane = container.querySelector(".react-flow__pane");
      if (pane === null) throw new TypeError("Missing pane");
      const position = { x: 60, y: 360 };
      const bounds = pane.getBoundingClientRect();
      expect(document.elementFromPoint(bounds.x + position.x, bounds.y + position.y)).toBe(pane);
      await userEvent.dblClick(pane, { position });
    },
    readViewport,
  };
}

export function DoubleClickHarness({ editable }: { readonly editable: boolean }) {
  const [diagram, setDiagram] = useState(sampleFlowchart);
  const editor = useDiagramEditor(diagram, (next) => {
    setDiagram(next);
    return Promise.resolve(next);
  });
  return (
    <FlowchartCanvas
      diagram={diagram}
      editable={editable}
      groupActions={noopGroupActions}
      selectedElement={undefined}
      selectedGroupId={undefined}
      onBeginNodeMove={() => {}}
      onChangeEdgeLabel={() => {}}
      onChangeNodeLabel={() => {}}
      onClearSelection={() => {}}
      onCommitNodePositions={() => {}}
      onConnectElements={() => {}}
      onCreateNode={(position) => void editor.addNode(position)}
      onRemoveEdge={() => {}}
      onRemoveElements={() => {}}
      onSelectElement={() => {}}
    />
  );
}

function waitForZoomAnimation(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, zoomAnimationMs);
  });
}
