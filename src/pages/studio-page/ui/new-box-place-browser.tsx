import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../entities/flowchart";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

/** 追加のボタンを続けて押しても、新しい箱がほかの箱に重ならず、見える所に置かれることを確かめる。 */

const repository = createIndexedDbFileRepository();
let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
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
});

afterEach(() => {
  cleanup();
});

describe.each([
  { add: "ノードを追加", kind: "フローチャート" },
  { add: "ノードを追加", kind: "C4 コンテナ" },
  { add: "クラスを追加", kind: "クラス図" },
  { add: "付箋を追加", kind: "クラス図" },
  { add: "エンティティを追加", kind: "ER 図" },
  { add: "状態を追加", kind: "状態遷移図" },
])("$kind: $add", ({ add, kind }) => {
  it("puts each new box in a free place that is visible", async () => {
    await create(kind);
    for (let count = 1; count <= 4; count += 1) {
      const existing = new Set(readBoxes().keys());
      // oxlint-disable-next-line no-await-in-loop
      await page.getByRole("button", { exact: true, name: add }).click();
      // oxlint-disable-next-line no-await-in-loop
      await expect.poll(() => readBoxes().size).toBe(existing.size + 1);
      // oxlint-disable-next-line no-await-in-loop
      await expectFreePlaces(existing);
    }
  });

  it("does not put boxes on top of each other when the button is pressed quickly", async () => {
    await create(kind);
    const existing = new Set(readBoxes().keys());
    const button = document.querySelector<HTMLElement>(`.canvas-toolbar [aria-label="${add}"]`);
    button?.click();
    button?.click();
    button?.click();
    await expect.poll(() => readBoxes().size).toBe(existing.size + 3);
    await expectFreePlaces(existing);
  });
});

it("shows the new box also when there is no free place left in the view", async () => {
  await create("フローチャート");
  const add = page.getByRole("button", { exact: true, name: "ノードを追加" });
  await add.click();
  await expect.poll(() => readBoxes().size).toBe(1);
  // 1つの箱だけで画面の真ん中がふさがるまで拡大する。
  await zoomInFully();
  for (let count = 2; count <= 8; count += 1) {
    const before = new Set(readBoxes().keys());
    // oxlint-disable-next-line no-await-in-loop
    await add.click();
    // oxlint-disable-next-line no-await-in-loop
    await expect.poll(() => readBoxes().size).toBe(count);
    // oxlint-disable-next-line no-await-in-loop
    await expectFreePlaces(before);
  }
});

it("keeps the new box clear of the toolbar when its buttons wrap in a narrow canvas", async () => {
  await create("フローチャート");
  const canvas = document.querySelector<HTMLElement>(".canvas-panel");
  canvas?.style.setProperty("width", "240px");
  await expect.poll(readToolbarHeight).toBeGreaterThan(100);
  for (let count = 1; count <= 6; count += 1) {
    const before = new Set(readBoxes().keys());
    // oxlint-disable-next-line no-await-in-loop
    await page.getByRole("button", { exact: true, name: "ノードを追加" }).click();
    // oxlint-disable-next-line no-await-in-loop
    await expect.poll(() => readBoxes().size).toBe(count);
    // oxlint-disable-next-line no-await-in-loop
    await expectFreePlaces(before);
  }
});

const readToolbarHeight = () =>
  document.querySelector(".canvas-toolbar")?.getBoundingClientRect().height;

async function zoomInFully() {
  const zoomIn = page.getByRole("button", { exact: true, name: "拡大" });
  for (let count = 0; count < 12 && zoomIn.element().matches(":enabled"); count += 1) {
    // oxlint-disable-next-line no-await-in-loop
    await zoomIn.click();
  }
}

async function create(kind: string) {
  await page.getByRole("button", { exact: true, name: "新規作成" }).click();
  await page.getByRole("radio", { exact: true, name: kind }).click();
  await page.getByRole("button", { exact: true, name: "作成" }).click();
  await expect.poll(() => document.querySelector(".canvas-toolbar")).not.toBeNull();
  await expect.poll(() => document.querySelector("[role=dialog]")).toBeNull();
  // はじめに図の全体を画面に収める動きを待つ。
  await waitUntilStill();
}

/** 新しい箱が、ほかのどの箱にも重ならず、道具箱にも隠れずに、キャンバスの中にある。 */
async function expectFreePlaces(existing: ReadonlySet<string>) {
  await waitUntilStill();
  const canvas = document.querySelector(".canvas-panel")?.getBoundingClientRect();
  const toolbar = document.querySelector(".canvas-toolbar")?.getBoundingClientRect();
  if (canvas === undefined || toolbar === undefined) throw new TypeError("Missing canvas");
  const boxes = readBoxes();
  const added = [...boxes].filter(([id]) => !existing.has(id));
  expect(added.length).toBeGreaterThan(0);
  for (const [id, box] of added) {
    const covering = [...boxes].filter(([other, rect]) => other !== id && isOverlapping(box, rect));
    expect(covering.map(([other]) => `${id} / ${other}`)).toEqual([]);
    expect(isOverlapping(box, toolbar)).toBe(false);
    expect(box.left).toBeGreaterThanOrEqual(canvas.left);
    expect(box.top).toBeGreaterThanOrEqual(canvas.top);
    expect(box.right).toBeLessThanOrEqual(canvas.right);
    expect(box.bottom).toBeLessThanOrEqual(canvas.bottom);
  }
}

/** 図の箱。グループや境界の枠も、重ねない相手に含める。 */
function readBoxes(): ReadonlyMap<string, DOMRect> {
  return new Map(
    [...document.querySelectorAll<HTMLElement>(".react-flow__node")].map((node) => [
      node.dataset.id ?? "",
      node.getBoundingClientRect(),
    ]),
  );
}

async function waitUntilStill() {
  let last = "";
  let sameCount = 0;
  await expect
    .poll(
      () => {
        const current = JSON.stringify([...readBoxes()]);
        sameCount = current === last ? sameCount + 1 : 0;
        last = current;
        return sameCount;
      },
      { interval: 50 },
    )
    .toBeGreaterThanOrEqual(6);
}

function isOverlapping(left: DOMRect, right: DOMRect): boolean {
  return (
    left.left < right.right &&
    right.left < left.right &&
    left.top < right.bottom &&
    right.top < left.bottom
  );
}
