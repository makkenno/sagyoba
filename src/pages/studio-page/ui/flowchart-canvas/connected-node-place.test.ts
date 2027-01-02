import { expect, it } from "vite-plus/test";
import { findConnectedNodePlace } from "./connected-node-place";

const from = toBox("from", { height: 40, width: 100, x: 100, y: 100 });
const size = { height: 40, width: 140 };

it.each([
  { place: "right", point: { x: 300, y: 120 }, position: { x: 300, y: 100 } },
  { place: "left", point: { x: 20, y: 120 }, position: { x: -120, y: 100 } },
  { place: "below", point: { x: 150, y: 300 }, position: { x: 80, y: 300 } },
  { place: "above", point: { x: 150, y: 20 }, position: { x: 80, y: -20 } },
])("puts the near side of the new node at the point on the $place", ({ point, position }) => {
  expect(findConnectedNodePlace([from], point, from, size)).toEqual({
    groupAnchorId: undefined,
    position,
  });
});

it.each([
  { place: "on the source", point: { x: 150, y: 120 } },
  { place: "right next to the source", point: { x: 210, y: 120 } },
  { place: "on another node", point: { x: 420, y: 120 } },
])("gives no place $place", ({ point }) => {
  const other = toBox("other", { height: 40, width: 100, x: 400, y: 100 });
  expect(findConnectedNodePlace([from, other], point, from, size)).toBeUndefined();
});

it("uses the innermost group around the point", () => {
  const outer = toBox("outer", { height: 600, width: 800, x: 0, y: 0 }, "flow-group-anchor");
  const inner = toBox("inner", { height: 400, width: 600, x: 50, y: 50 }, "flow-group-anchor");
  const toGroup = (point: { readonly x: number; readonly y: number }) =>
    findConnectedNodePlace([outer, inner, from], point, from, size)?.groupAnchorId;

  expect(toGroup({ x: 400, y: 300 })).toBe("inner");
  expect(toGroup({ x: 700, y: 300 })).toBe("outer");
  expect(toGroup({ x: 900, y: 300 })).toBeUndefined();
});

function toBox(
  id: string,
  { height, width, x, y }: Record<"height" | "width" | "x" | "y", number>,
  type = "flow-node",
) {
  return { id, measured: { height, width }, position: { x, y }, type };
}
