import { expect, it } from "vite-plus/test";
import { addConnectedNode } from "./flowchart-connected-node";
import { sampleFlowchart } from "./sample-flowchart-fixture";

const position = { x: 500, y: 300 };
const [source] = sampleFlowchart.nodes;

it("adds a node and an edge from the source to it", () => {
  const next = addConnectedNode(sampleFlowchart, {
    from: { id: source.id, type: "node" },
    position,
  });
  const node = next.nodes.at(-1);

  expect(next.nodes).toHaveLength(sampleFlowchart.nodes.length + 1);
  expect(node).toMatchObject({ position });
  expect(next.edges).toHaveLength(sampleFlowchart.edges.length + 1);
  expect(next.edges.at(-1)).toMatchObject({
    from: { id: source.id, type: "node" },
    to: { id: node?.id, type: "node" },
  });
});

it("puts the node in the given group", () => {
  const diagram = {
    ...sampleFlowchart,
    groups: [{ id: "team", label: "Team", order: 1 }],
  };
  const next = addConnectedNode(diagram, {
    from: { id: source.id, type: "node" },
    groupId: "team",
    position,
  });

  expect(next.nodes.at(-1)?.groupId).toBe("team");
});

it("adds nothing when the source is gone", () => {
  expect(addConnectedNode(sampleFlowchart, { from: { id: "gone", type: "node" }, position })).toBe(
    sampleFlowchart,
  );
});
