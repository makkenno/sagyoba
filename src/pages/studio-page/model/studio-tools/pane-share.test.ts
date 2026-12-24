import { describe, expect, it } from "vite-plus/test";
import { limitPaneWidth } from "./pane-share";

describe("limitPaneWidth", () => {
  it("keeps a readable width on both sides", () => {
    expect(limitPaneWidth(700, 1000)).toBe(700);
    expect(limitPaneWidth(10, 1000)).toBe(280);
    expect(limitPaneWidth(990, 1000)).toBe(720);
  });

  it("still leaves room to move when both sides are narrow", () => {
    expect(limitPaneWidth(0, 500)).toBe(200);
    expect(limitPaneWidth(500, 500)).toBe(300);
  });
});
