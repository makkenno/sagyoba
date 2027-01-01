import { MantineProvider } from "@mantine/core";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import {
  addStateDiagramState,
  stateDiagramTemplate,
  type StateDiagram,
} from "../../../../entities/flowchart";
import { StateDiagramCanvas } from "./state-diagram-canvas";
import "@mantine/core/styles.css";
import "../studio-page.css";

it("puts a new state inside the composite state that fills the view, without widening it", async () => {
  const container = document.createElement("div");
  container.style.cssText = "height:600px;width:800px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  const saved: { diagram: StateDiagram } = { diagram: toWideComposite() };
  root.render(
    <MantineProvider>
      <NewStateHarness
        initial={saved.diagram}
        onSave={(next) => {
          saved.diagram = next;
        }}
      />
    </MantineProvider>,
  );
  const readFrameSize = () => {
    const frame = container.querySelector<HTMLElement>(".react-flow__node-state-composite");
    return { height: frame?.offsetHeight, width: frame?.offsetWidth };
  };
  try {
    await expect.poll(() => readFrameSize().width).toBeGreaterThan(900);
    const size = readFrameSize();
    await page.getByRole("button", { exact: true, name: "状態を追加" }).click();
    await expect.poll(() => saved.diagram.stateModel.states.length).toBe(4);
    expect(saved.diagram.stateModel.states.at(-1)).toMatchObject({ parentStateId: "state_1" });
    await expect
      .poll(() => container.querySelectorAll(".react-flow__node-state-node").length)
      .toBe(3);
    expect(readFrameSize()).toEqual(size);
  } finally {
    root.unmount();
    container.remove();
  }
});

export function NewStateHarness(props: {
  readonly initial: StateDiagram;
  readonly onSave: (diagram: StateDiagram) => void;
}) {
  const [diagram, setDiagram] = useState(props.initial);
  return (
    <StateDiagramCanvas
      diagram={diagram}
      selection={undefined}
      onClearSelection={() => {}}
      onEdit={(edit) => {
        const next = edit(diagram);
        setDiagram(next);
        props.onSave(next);
        return Promise.resolve(next);
      }}
      onSelect={() => {}}
    />
  );
}

/** 離れた2つの状態を入れた、画面いっぱいに映る複合状態。 */
function toWideComposite(): StateDiagram {
  const empty = { ...stateDiagramTemplate, stateModel: { states: [], transitions: [] } };
  const composite = addStateDiagramState(empty, { kind: "composite" });
  const first = addStateDiagramState(composite, {
    parentStateId: "state_1",
    position: { x: 0, y: 0 },
  });
  return addStateDiagramState(first, { parentStateId: "state_1", position: { x: 900, y: 600 } });
}
