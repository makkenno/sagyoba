import { describe, expect, it } from "vite-plus/test";
import { toFlowNodeCenter, toFlowNodeSize } from "./flowchart-node-geometry";

describe("flowchart node geometry", () => {
  it("calculates centers from the visible node size", () => {
    expect(toFlowNodeCenter({ x: 100, y: 100 }, "process")).toEqual({ x: 170, y: 121 });
    expect(toFlowNodeCenter({ x: 100, y: 100 }, "decision")).toEqual({ x: 170, y: 144 });
  });

  it("expands flexible node widths for long labels", () => {
    expect(toFlowNodeSize("process", "かなり長いノードタイトルです").width).toBeGreaterThan(140);
  });

  it("改行した名前は、いちばん長い行の幅と、行の数の高さにする", () => {
    const longLine = "かなり長いノードタイトルです";
    const one = toFlowNodeSize("process", longLine);
    const two = toFlowNodeSize("process", `注文\n${longLine}`);
    const three = toFlowNodeSize("process", `注文\n${longLine}\n確認`);

    expect(two.width).toBe(one.width);
    expect(three.width).toBe(one.width);
    expect(two.height).toBeGreaterThan(one.height);
    expect(three.height).toBeGreaterThan(two.height);
  });

  it("1行の名前では、どの形でも決まった高さのまま変えない", () => {
    const shapes = ["process", "decision", "terminal", "circle", "fork", "junction"] as const;

    expect(shapes.map((shape) => toFlowNodeSize(shape, "注文").height)).toEqual(
      shapes.map((shape) => toFlowNodeSize(shape).height),
    );
  });

  it("大きさの決まった点や棒は、改行しても大きさを変えない", () => {
    const shapes = ["fork", "junction"] as const;

    expect(shapes.map((shape) => toFlowNodeSize(shape, "注文\n確認"))).toEqual(
      shapes.map((shape) => toFlowNodeSize(shape)),
    );
  });

  it("丸は、名前が収まるあいだは同じ大きさで、収まらないときだけ広げる", () => {
    const base = { height: 72, width: 72 };
    const large = toFlowNodeSize("circle", "1. 注文を\n受け付ける");

    expect(toFlowNodeSize("circle", "注文\n確認")).toEqual(base);
    expect(toFlowNodeSize("circle", "新しいノード")).toEqual(base);
    expect(large.width).toBeGreaterThan(72);
    expect(large.height).toBe(large.width);
    expect(toFlowNodeSize("circle", "Authentication").width).toBeGreaterThan(105);
  });

  it("長い文は決めた幅で折り返し、幅を止めて高さを伸ばす", () => {
    const long = "注文の内容を確認して、在庫が足りないときは倉庫の担当者に連絡する";
    const one = toFlowNodeSize("process", long);
    const two = toFlowNodeSize("process", long.repeat(2));

    expect(one.width).toBe(224);
    expect(two.width).toBe(one.width);
    expect(one.height).toBeGreaterThan(toFlowNodeSize("process").height);
    expect(two.height).toBeGreaterThan(one.height);
  });

  it("英語は語の切れ目で折り返し、幅を超える語だけを途中で折る", () => {
    const line = 16.25;
    const word = "a".repeat(20);

    expect(toFlowNodeSize("process", `${word} ${word}`).height).toBe(42 + line);
    expect(toFlowNodeSize("process", word.repeat(3)).height).toBe(42 + line * 2);
  });

  it("ひし形は、折り返した文の四隅が収まるように、幅と高さの両方を広げる", () => {
    const size = toFlowNodeSize("decision", "在庫が足りないときは倉庫の担当者に連絡するか");

    expect(size.width).toBeGreaterThan(200);
    expect(size.width).toBeLessThan(300);
    expect(160 / (size.width * 0.95) + (2 * 16.25) / (size.height * 0.9)).toBeLessThanOrEqual(1);
  });

  it("六角形は、折り返した文が斜めの線に重ならないように広げ、1行の文では広げない", () => {
    const long = "注文の内容を確認して、在庫が足りないときは倉庫の担当者に連絡する";

    expect(toFlowNodeSize("hexagon", long).width).toBeGreaterThan(
      toFlowNodeSize("process", long).width,
    );
    expect(toFlowNodeSize("hexagon", "注文の内容を確認する")).toEqual({ height: 42, width: 182 });
  });
});
