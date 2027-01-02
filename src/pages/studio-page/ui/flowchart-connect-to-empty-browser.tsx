import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../entities/flowchart";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

/** 線を空いた所で離すと、つながった箱ができ、そのまま名前を書けることを確かめる。 */

const source = `flowchart LR
  start@{ shape: rect, label: "Start" }
  subgraph team["Team"]
    member@{ shape: rect, label: "Member" }
    partner@{ shape: rect, label: "Partner" }
  end
  %% layout start 100 100
  %% layout member 100 300
  %% layout partner 500 420`;

const boxes = ".react-flow__node-flow-node";
const lines = ".react-flow__edge";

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

it("adds a connected node where the line is dropped, ready to be named", async () => {
  await importSource();
  const point = dragFromHandle("start", { x: 220, y: 0 });

  await expect.poll(() => count(boxes)).toBe(4);
  await expect.poll(() => count(lines)).toBe(1);
  await expect.poll(isNaming).toBe(true);
  await userEvent.keyboard("Next step{Enter}");
  await expect.poll(() => toNewBox().textContent).toBe("Next step");
  const box = toNewBox().getBoundingClientRect();
  expect(Math.abs(box.left - point.x)).toBeLessThan(3);
  expect(Math.abs(box.top + box.height / 2 - point.y)).toBeLessThan(3);
  expect(find(lines).getAttribute("aria-label")).toMatch(/^Edge from start to /u);
});

it("removes both the node and the line with one undo", async () => {
  await importSource();
  dragFromHandle("start", { x: 220, y: 0 });
  await expect.poll(isNaming).toBe(true);
  await userEvent.keyboard("{Escape}");
  await expect.poll(isNaming).toBe(false);
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();

  await expect.poll(() => count(boxes)).toBe(3);
  expect(count(lines)).toBe(0);
});

it("puts the new node in the group where the line is dropped", async () => {
  await importSource();
  const before = toGroupFrame();
  dragFromHandle("member", { x: 120, y: 0 });
  await expect.poll(isNaming).toBe(true);
  // 中の箱として数えられるので、選ぶと「グループから外す」が出る。
  await expect
    .element(page.getByRole("button", { name: "グループから外す", exact: true }))
    .toBeVisible();
  expect(toGroupFrame().left).toBeCloseTo(before.left, 0);
});

it("adds nothing when dropped on the toolbar or right next to the source", async () => {
  await importSource();
  const toolbar = find(".canvas-toolbar").getBoundingClientRect();
  const handle = toHandle("start").getBoundingClientRect();
  dragFromHandle("start", { x: 9, y: 0 });
  dragFromHandle("start", {
    x: toolbar.x + toolbar.width / 2 - (handle.x + handle.width / 2),
    y: toolbar.y + toolbar.height / 2 - (handle.y + handle.height / 2),
  });
  // 先の2回で足していれば、この1つより多くなる。
  dragFromHandle("start", { x: 220, y: 0 });
  await expect.poll(isNaming).toBe(true);

  expect(count(boxes)).toBe(4);
  expect(count(lines)).toBe(1);
});

async function importSource() {
  await page.getByRole("button", { name: "Mermaid からインポート", exact: true }).click();
  await page.getByRole("textbox", { name: "Mermaid コード", exact: true }).fill(source);
  await page.getByRole("button", { name: "インポート", exact: true }).click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.poll(() => count(boxes)).toBe(3);
}

function toGroupFrame(): DOMRect {
  return find("[data-group-id]").getBoundingClientRect();
}

/** 箱の右の点から線を引き、そこから shift だけ離れた所で離す。離した所を返す。 */
function dragFromHandle(nodeId: string, shift: { readonly x: number; readonly y: number }) {
  const handle = toHandle(nodeId);
  const { height, width, x, y } = handle.getBoundingClientRect();
  const start = { x: x + width / 2, y: y + height / 2 };
  const end = { x: start.x + shift.x, y: start.y + shift.y };
  fireMouse(handle, "mousedown", start);
  fireMouse(document, "mousemove", { x: start.x + 5, y: start.y });
  fireMouse(document, "mousemove", end);
  fireMouse(document, "mouseup", end);
  return end;
}

function fireMouse(
  receiver: EventTarget,
  type: string,
  point: { readonly x: number; readonly y: number },
) {
  receiver.dispatchEvent(
    new MouseEvent(type, {
      bubbles: true,
      button: 0,
      clientX: point.x,
      clientY: point.y,
      view: globalThis.window,
    }),
  );
}

function toHandle(nodeId: string): HTMLElement {
  return find(`${boxes}[data-id="${nodeId}"] .react-flow__handle-right`);
}

function toNewBox(): HTMLElement {
  const known = ["start", "member", "partner"].map((id) => `:not([data-id="${id}"])`).join("");
  return find(`${boxes}${known}`);
}

function isNaming(): boolean {
  return document.activeElement?.matches(".flow-node-input") === true;
}

function count(selector: string): number {
  return document.querySelectorAll(selector).length;
}

function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) throw new TypeError(`Missing ${selector}`);
  return element;
}
