import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { StudioPage } from "../studio-page";
import { readCanvasTransitionIds, repository } from "./state-diagram-ui-driver";
import "@mantine/core/styles.css";
import "../studio-page.css";

/**
 * 状態がサイクルする図（自己遷移・往復・後ろへ戻る遷移・複合状態をまたぐ遷移）を読み込み、
 * 線がほかの状態を突き抜けず、ラベルが重ならないことを、画面に描かれた線で確かめる。
 */

const source = `stateDiagram-v2
[*] --> A
state "待機" as A
state "受付" as B
state "確認中" as X
state "処理" as C
A --> A: retry
A --> B: submit
B --> A: cancel
B --> X: check
X --> C: ok
C --> A: reset
C --> B: back
state "作業" as W {
  [*] --> E
  state "編集" as E
  state "確認" as F
  E --> F: next
  F --> E: fix
}
C --> W: start
W --> W: reload
F --> A: abort`;

let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
});

afterEach(() => {
  cleanup();
});

async function renderImported(): Promise<HTMLElement> {
  const container = document.createElement("div");
  container.style.cssText = "height:880px;width:1380px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <StudioPage />
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  await page.getByRole("button", { name: "Mermaid からインポート", exact: true }).click();
  await page.getByRole("textbox", { name: "Mermaid コード", exact: true }).fill(source);
  await page.getByRole("button", { name: "インポート", exact: true }).click();
  await expect.poll(() => readCanvasTransitionIds(container)).toHaveLength(14);
  return container;
}

type Rect = Pick<DOMRect, "bottom" | "left" | "right" | "top">;

function rectOf(container: HTMLElement, stateId: string): Rect | undefined {
  return container
    .querySelector(`.react-flow__node-state-node[data-id="${stateId}"]`)
    ?.getBoundingClientRect();
}

/** 線の上の点のうち、両端以外の状態の中に入るもの。 */
function findCrossings(container: HTMLElement): string[] {
  const states = [...container.querySelectorAll<HTMLElement>(".react-flow__node-state-node")].map(
    (node) => node.dataset.id ?? "",
  );
  return [...container.querySelectorAll<SVGGElement>(".react-flow__edge")].flatMap((edge) => {
    const [, from = "", to = ""] =
      /Edge from (\S+) to (\S+)/u.exec(edge.getAttribute("aria-label") ?? "") ?? [];
    const path = edge.querySelector<SVGPathElement>("path.react-flow__edge-path");
    if (path === null) return [];
    const matrix = path.getScreenCTM();
    const length = path.getTotalLength();
    const others = states.filter((id) => id !== from && id !== to);
    return Array.from({ length: 40 }, (_, step) =>
      path.getPointAtLength((length * step) / 39),
    ).flatMap((point) => {
      const screen = matrix === null ? point : point.matrixTransform(matrix);
      const hit = others.find((id) => isInside(rectOf(container, id), screen));
      return hit === undefined ? [] : [`${from}->${to} crosses ${hit}`];
    });
  });
}

function isInside(rect: Rect | undefined, point: { readonly x: number; readonly y: number }) {
  const inset = 2;
  return (
    rect !== undefined &&
    point.x > rect.left + inset &&
    point.x < rect.right - inset &&
    point.y > rect.top + inset &&
    point.y < rect.bottom - inset
  );
}

function findLabelOverlaps(container: HTMLElement): string[] {
  const labels = [...container.querySelectorAll<HTMLElement>(".state-transition-label")];
  return labels.flatMap((label, index) =>
    labels.slice(index + 1).flatMap((other) => {
      const a = label.getBoundingClientRect();
      const b = other.getBoundingClientRect();
      const overlaps = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      return overlaps ? [`${label.textContent} overlaps ${other.textContent}`] : [];
    }),
  );
}

it("draws cycles without lines going through other states or overlapping labels", async () => {
  const container = await renderImported();
  expect(findCrossings(container)).toEqual([]);
  expect(findLabelOverlaps(container)).toEqual([]);
  const paths = [...container.querySelectorAll("path.react-flow__edge-path")].map((path) =>
    path.getAttribute("d"),
  );
  expect(new Set(paths).size).toBe(paths.length);
});
