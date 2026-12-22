import { describe, expect, it } from "vite-plus/test";
import { toFlowNodeCenter, toFlowNodeSize } from "./flow-node-geometry";

describe("flow node geometry", () => {
  it("calculates centers from the visible node size", () => {
    expect(toFlowNodeCenter({ x: 100, y: 100 }, "process")).toEqual({ x: 170, y: 121 });
    expect(toFlowNodeCenter({ x: 100, y: 100 }, "decision")).toEqual({ x: 170, y: 144 });
  });

  it("expands flexible node widths for long labels", () => {
    expect(toFlowNodeSize("process", "かなり長いノードタイトルです").width).toBeGreaterThan(140);
    expect(toFlowNodeSize("circle", "かなり長いノードタイトルです").width).toBe(72);
  });
});
