import { describe, expect, it } from "vite-plus/test";
import { isInsideGroup } from "./flowchart-group";
import { sampleFlowchart } from "./sample-flowchart-fixture";
import type { FlowchartDiagram } from "./types";

describe("isInsideGroup", () => {
  const [node, ...others] = sampleFlowchart.nodes;
  const diagram: FlowchartDiagram = {
    ...sampleFlowchart,
    groups: [
      { id: "root", label: "Root", order: 1 },
      { id: "child", label: "Child", order: 2, parentGroupId: "root" },
      { id: "other", label: "Other", order: 3 },
    ],
    nodes: node === undefined ? [] : [{ ...node, groupId: "child", id: "inside" }, ...others],
  };

  it.each([
    { element: { id: "inside", type: "node" }, expected: ["root", "child"] },
    { element: { id: "child", type: "group" }, expected: ["root"] },
    { element: { id: "root", type: "group" }, expected: [] },
    { element: { id: "missing", type: "node" }, expected: [] },
  ] as const)("finds every group around the $element.type $element.id", ({ element, expected }) => {
    const groupIds = ["root", "child", "other"];

    expect(groupIds.filter((groupId) => isInsideGroup(diagram, element, groupId))).toEqual(
      expected,
    );
  });
});
