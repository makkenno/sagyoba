import { describe, expect, it } from "vite-plus/test";
import { findFreePlace, type PlaceRect } from "./free-place";

const size = { height: 40, width: 100 };
const area = { height: 600, width: 800, x: 0, y: 0 };
const start = { x: 350, y: 280 };

describe("findFreePlace", () => {
  it("keeps the wanted place when nothing is there", () => {
    expect(findFreePlace({ area, boxes: [], frames: [], size, start })).toEqual(start);
  });

  it("puts box after box inside the area without overlaps, until it is full", () => {
    const first = { height: 90.5, width: 180.25, x: 300.5, y: 250.75 };
    const boxes = [first, ...fillArea(first)];
    expect(boxes.length).toBeGreaterThan(20);
    expect(
      boxes.flatMap((box, index) =>
        boxes.slice(index + 1).filter((other) => isCloserThan(box, other, 24)),
      ),
    ).toEqual([]);
    expect(boxes.filter((box) => !isInArea(box))).toEqual([]);
  });

  it("chooses the nearest free place", () => {
    const boxes = [{ ...start, ...size }];
    expect(findFreePlace({ area, boxes, frames: [], size, start })).toEqual({ x: 350, y: 344 });
  });

  it("finds a place outside when there is no area", () => {
    const boxes = [{ height: 2000, width: 1000, x: 0, y: 0 }];
    expect(findFreePlace({ area, boxes, frames: [], size, start })).toBeUndefined();
    expect(findFreePlace({ boxes, frames: [], size, start })).toEqual({ x: 350, y: -64 });
  });

  it("stays out of frames, or fits completely inside one when allowed", () => {
    const frame = { height: 600, width: 520, x: 280, y: 0 };
    const input = { area, boxes: [], frames: [frame], size, start };
    expect(findFreePlace(input)).toEqual({ x: 156, y: 280 });
    expect(findFreePlace({ ...input, allowInsideFrames: true })).toEqual(start);
    const edgeStart = { x: 290, y: 280 };
    expect(findFreePlace({ ...input, allowInsideFrames: true, start: edgeStart })).toEqual({
      x: 336,
      y: 280,
    });
  });

  it("returns nothing when the area is smaller than the box", () => {
    const small = { height: 30, width: 50, x: 0, y: 0 };
    expect(findFreePlace({ area: small, boxes: [], frames: [], size, start })).toBeUndefined();
  });
});

/** 置ける場所がなくなるまで、同じ大きさの箱を足す。 */
function fillArea(first: PlaceRect): readonly PlaceRect[] {
  const added: PlaceRect[] = [];
  for (;;) {
    const place = findFreePlace({ area, boxes: [first, ...added], frames: [], size, start });
    if (place === undefined) return added;
    added.push({ ...place, ...size });
  }
}

function isInArea({ height, width, x, y }: PlaceRect): boolean {
  return x >= 0 && y >= 0 && x + width <= area.width && y + height <= area.height;
}

function isCloserThan(left: PlaceRect, right: PlaceRect, gap: number): boolean {
  return (
    left.x < right.x + right.width + gap &&
    right.x < left.x + left.width + gap &&
    left.y < right.y + right.height + gap &&
    right.y < left.y + left.height + gap
  );
}
