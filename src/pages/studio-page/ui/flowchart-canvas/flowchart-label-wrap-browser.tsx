import { MantineProvider } from "@mantine/core";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vite-plus/test";
import {
  flowchartNodeShapes,
  layoutFlowchart,
  toFlowchartNodeSize,
  type FlowchartDiagram,
  type NodeShape,
} from "../../../../entities/flowchart";
import { FlowchartCanvas } from "./flowchart-canvas";
import { noopGroupActions } from "./flow-canvas-test-actions";
import "@mantine/core/styles.css";
import "../studio-page.css";

const japanese =
  "注文の内容を確認して、在庫が足りないときは倉庫の担当者に連絡し、入荷の予定日を聞いてから返事をする";
const english = "Check the order, then ask the warehouse team when the missing items will arrive";
const url = "https://example.com/orders/2027/01/02/details/very-long-path-without-any-space";
const lineHeight = 16.25;
/** 改行した長い文。1行目は短く、2行目だけを折り返す。 */
const multiline = `確認する\n${japanese}`;

/** 結合点とフォークは、大きさを変えず、長い文を出す形ではない。 */
const wrappingShapes = flowchartNodeShapes
  .map(({ id }) => id)
  .filter((shape) => shape !== "junction" && shape !== "fork");

describe("フローチャートの箱の長い文", () => {
  let root: Root | undefined;

  afterEach(() => {
    root?.unmount();
    document.body.innerHTML = "";
  });

  it.each([
    { label: japanese, name: "日本語", maxWidth: 230, shape: "process" },
    { label: english, name: "英語", maxWidth: 230, shape: "process" },
    { label: url, name: "空白のない長い語", maxWidth: 230, shape: "process" },
    { label: multiline, name: "改行のある文", maxWidth: 230, shape: "process" },
    { label: japanese, name: "角の丸い箱", maxWidth: 280, shape: "terminal" },
    { label: japanese, name: "ひし形", maxWidth: 300, shape: "decision" },
    { label: english, name: "ひし形の英語", maxWidth: 300, shape: "decision" },
  ] as const)(
    "$name は決めた幅で折り返し、見積もりと同じ高さに伸ばす",
    async ({ label, maxWidth, shape }) => {
      root = renderNode(label, shape);
      const { box, text } = await readNode();
      const estimated = toFlowchartNodeSize({ label, shape });

      expect(text.element.textContent).toBe(label);
      expect(box.width).toBeLessThanOrEqual(maxWidth);
      expect(Math.abs(box.width - estimated.width)).toBeLessThanOrEqual(8);
      // 折り返しの位置は文字の幅で変わるので、1行分までの違いは許す。
      expect(Math.abs(box.height - estimated.height)).toBeLessThanOrEqual(17);
      expect(text.lineCount).toBeGreaterThan(2);
      expect(text.lineCount * lineHeight).toBeLessThanOrEqual(box.height);
    },
  );

  it("ひし形は、折り返した文の四隅が線からはみ出さない大きさにする", async () => {
    root = renderNode(japanese, "decision");
    const { box, text } = await readNode();

    // ひし形の線は、箱の幅の95%、高さの90%の所を通る。
    expect(
      text.width / (box.width * 0.95) + (text.lineCount * lineHeight) / (box.height * 0.9),
    ).toBeLessThanOrEqual(1);
  });

  it("長い文の箱を自動で整列すると、画面に出た箱どうしが重ならない", async () => {
    const shapes: readonly NodeShape[] = ["process", "decision", "terminal", "database"];
    const nodes = shapes.map((shape, order) => ({
      id: shape,
      label: japanese,
      order,
      position: { x: 0, y: 0 },
      shape,
    }));
    root = renderDiagram(layoutFlowchart({ ...toDiagram("", "process"), direction: "TB", nodes }));
    await expect.poll(() => document.querySelectorAll(".flow-node > span").length).toBe(4);
    const boxes = [...document.querySelectorAll(".flow-node")].map((node) =>
      node.getBoundingClientRect(),
    );

    expect(
      boxes.flatMap((box, index) => boxes.slice(index + 1).filter((other) => overlaps(box, other))),
    ).toEqual([]);
  });

  it.each([
    { expected: { height: 42, width: 140 }, shape: "hexagon" },
    { expected: { height: 58, width: 140 }, shape: "extract" },
    { expected: { height: 56, width: 140 }, shape: "document" },
  ] as const)(
    "1行の名前では、$shape の箱の大きさも文の位置も変えない",
    async ({ expected, shape }) => {
      root = renderNode("注文を見る", shape);
      const { box, text } = await readNode();

      expect(box).toEqual(expected);
      expect(text.element.style.cssText).toBe("");
    },
  );

  it("画面で1行に収まる英語では、箱を広げる指定を付けない", async () => {
    root = renderNode("Send a notification to the user", "hexagon");
    const { box, text } = await readNode();

    expect(text.lineCount).toBe(1);
    expect(box.height).toBe(42);
    expect(text.element.style.cssText).toBe("");
  });

  it("短い名前の箱は、今までの大きさのまま変えない", async () => {
    root = renderNode("注文を確認する", "decision");
    const { box } = await readNode();

    expect(box).toEqual({ height: 88, width: 140 });
  });
});

describe("折り返した文と、形の線", () => {
  let root: Root | undefined;

  afterEach(() => {
    root?.unmount();
    document.body.innerHTML = "";
  });

  it.each(
    wrappingShapes.flatMap((shape) => [
      { label: japanese, name: "日本語", shape },
      { label: english, name: "英語", shape },
      { label: japanese.repeat(5), name: "とても長い文", shape },
      { label: "Warehouse Management System", name: "2行になる幅の広い英語", shape },
      { label: english.toUpperCase(), name: "大文字の英語", shape },
      { label: "在庫を\n確認する", name: "改行した短い文", shape },
    ]),
  )("$shape の箱では、折り返した文（$name）が形の線に重ならない", async ({ label, shape }) => {
    root = renderNode(label, shape);
    await readNode();

    expect(readLinesOverText()).toEqual([]);
  });
});

/** 1行の文でも重なる、真ん中を横切る飾りの線は確かめない。 */
function readShapeLines(): readonly SVGPathElement[] {
  const isCrossedByDetails =
    document.querySelector(".flow-node-shape-divided-process, .flow-node-shape-lined-document") !==
    null;
  return [
    ...document.querySelectorAll<SVGPathElement>(
      isCrossedByDetails ? ".flow-node-frame-outline" : ".flow-node-frame path",
    ),
  ];
}

/** 画面に出た文の行の中を通る、形の線の点。 */
function readLinesOverText(): readonly { readonly x: number; readonly y: number }[] {
  const text = document.querySelector(".flow-node > span");
  if (text === null) throw new Error("箱の文が見つかりません。");
  const range = document.createRange();
  range.selectNodeContents(text);
  const lines = [...range.getClientRects()];
  const sampleCount = 600;

  return readShapeLines().flatMap((path) => {
    const matrix = path.getScreenCTM();
    if (matrix === null) throw new Error("形の線の位置が分かりません。");
    const length = path.getTotalLength();

    return Array.from({ length: sampleCount }, (_, index) =>
      path.getPointAtLength((length * index) / sampleCount).matrixTransform(matrix),
    )
      .filter((point) =>
        lines.some(
          (line) =>
            point.x > line.left &&
            point.x < line.right &&
            point.y > line.top &&
            point.y < line.bottom,
        ),
      )
      .map(({ x, y }) => ({ x, y }));
  });
}

function overlaps(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function renderNode(label: string, shape: NodeShape): Root {
  return renderDiagram(toDiagram(label, shape));
}

function renderDiagram(diagram: FlowchartDiagram): Root {
  const container = document.createElement("div");
  container.className = "app-shell";
  container.style.cssText = "width:960px;height:720px;display:grid";
  // アプリ全体の書体（app/styles.css）にそろえる。折り返しの位置は、書体の幅で変わる。
  container.style.fontFamily = "Inter, ui-sans-serif, system-ui, sans-serif";
  document.body.append(container);
  const nextRoot = createRoot(container);
  nextRoot.render(
    <MantineProvider>
      <FlowchartCanvas
        diagram={diagram}
        groupActions={noopGroupActions}
        selectedElement={undefined}
        selectedGroupId={undefined}
        onBeginNodeMove={() => {}}
        onChangeEdgeLabel={() => {}}
        onChangeNodeLabel={() => {}}
        onClearSelection={() => {}}
        onCommitNodePositions={() => {}}
        onConnectElements={() => {}}
        onCreateNode={() => {}}
        onRemoveEdge={() => {}}
        onRemoveElements={() => {}}
        onSelectElement={() => {}}
      />
    </MantineProvider>,
  );
  return nextRoot;
}

/** 画面の倍率に左右されない、箱と文の大きさ。 */
async function readNode() {
  await expect.poll(() => document.querySelector(".flow-node > span") !== null).toBe(true);
  const box = document.querySelector<HTMLElement>(".flow-node");
  const text = document.querySelector<HTMLElement>(".flow-node > span");
  if (box === null || text === null) throw new Error("箱が見つかりません。");

  return {
    box: { height: box.offsetHeight, width: box.offsetWidth },
    text: { element: text, lineCount: countRenderedLines(text), width: text.offsetWidth },
  };
}

function countRenderedLines(element: HTMLElement): number {
  const range = document.createRange();
  range.selectNodeContents(element);
  return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
}

function toDiagram(label: string, shape: NodeShape): FlowchartDiagram {
  return {
    createdAt: "2027-01-02T00:00:00.000Z",
    direction: "LR",
    edges: [],
    groups: [],
    id: "label-wrap-diagram",
    nodes: [{ id: "a", label, order: 1, position: { x: 0, y: 0 }, shape }],
    title: "長い文",
    type: "flowchart",
    updatedAt: "2027-01-02T00:00:00.000Z",
  };
}
