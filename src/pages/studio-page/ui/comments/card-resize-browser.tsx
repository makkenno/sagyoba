import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { renderSurface } from "./comment-surface-test-render";

const log = '{"by":"user","id":"t","on":"api","text":"質問"}';
let cleanup = () => {};

beforeEach(async () => {
  window.localStorage.clear();
  await page.viewport(1200, 800);
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const card = page.getByRole("region", { name: "コメント: 注文API" });
const handle = page.getByRole("button", { name: "コメントの幅を変える" });
const readWidth = () => card.element().getBoundingClientRect().width;

async function openThread() {
  ({ cleanup } = await renderSurface(log));
  await page.getByRole("button", { name: "コメントの一覧（未解決 1件）" }).click();
  await page.getByRole("button", { name: /質問/u }).click();
  await expect.element(card).toBeVisible();
}

function drag(distance: number) {
  const element = handle.element();
  const { x, y } = element.getBoundingClientRect();
  const fire = (type: string, clientX: number) =>
    element.dispatchEvent(
      new PointerEvent(type, { bubbles: true, button: 0, clientX, clientY: y + 20, pointerId: 1 }),
    );
  element.setPointerCapture = () => {};
  fire("pointerdown", x);
  fire("pointermove", x + distance);
  fire("pointerup", x + distance);
}

it("keeps the dragged width for the next time, and resets on a double click", async () => {
  await openThread();
  expect(readWidth()).toBe(320);
  drag(120);
  await expect.poll(readWidth).toBe(440);

  cleanup();
  await openThread();
  expect(readWidth()).toBe(440);
  await handle.dblClick();
  await expect.poll(readWidth).toBe(320);
});

it("stays inside the diagram and above the smallest width", async () => {
  await openThread();
  drag(5000);
  await expect.poll(readWidth).toBe(840);
  drag(-5000);
  await expect.poll(readWidth).toBe(260);
});

it("resizes with the arrow keys", async () => {
  await openThread();
  handle.element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.poll(readWidth).toBe(340);
});

it("does not offer to resize on a narrow screen", async () => {
  await page.viewport(390, 800);
  await openThread();
  await expect.element(handle).not.toBeInTheDocument();
});
