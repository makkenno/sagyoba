import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent, type Locator } from "vite-plus/test/browser/context";
import { renderSurface } from "./comment-surface-test-render";

const log = '{"by":"user","id":"t","on":"api","text":"質問"}';
const card = page.getByRole("region", { name: "コメント: 注文API" });
const list = page.getByRole("region", { name: "コメント: 一覧" });
const corner = page.getByRole("button", { name: "コメントの大きさを変える" });
const listButton = page.getByRole("button", { name: /コメントの一覧/u });
let cleanup = () => {};

beforeEach(async () => {
  window.localStorage.clear();
  await page.viewport(1200, 800);
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function readBox(target: Locator) {
  const { height, left, top, width } = target.element().getBoundingClientRect();
  const surface = target.element().closest(".comment-surface")?.getBoundingClientRect();
  return {
    height: Math.round(height),
    width: Math.round(width),
    x: Math.round(left - (surface?.left ?? 0)),
    y: Math.round(top - (surface?.top ?? 0)),
  };
}

function findBody(): Element {
  const body = card.element().querySelector(".comment-card-body");
  if (body === null) throw new Error("吹き出しに、送る所がありません");
  return body;
}

async function drag(handle: Locator, x: number, y: number) {
  await userEvent.dragAndDrop(handle, handle, {
    force: true,
    sourcePosition: { x: 9, y: 9 },
    targetPosition: { x: 9 + x, y: 9 + y },
  });
}

async function openThread() {
  await listButton.click();
  await page.getByRole("button", { name: /質問/u }).click();
  await expect.element(card).toBeVisible();
}

async function renderThread(text = log) {
  const surface = await renderSurface(text);
  ({ cleanup } = surface);
  await openThread();
  return surface;
}

it("changes the width and the height together, and leaves the top left corner in place", async () => {
  await renderThread();
  const before = readBox(card);
  await drag(corner, 100, 80);
  const larger = { ...before, height: before.height + 80, width: before.width + 100 };
  await expect.poll(() => readBox(card)).toEqual(larger);
  await drag(corner, -60, -30);
  const smaller = { ...larger, height: larger.height - 30, width: larger.width - 60 };
  await expect.poll(() => readBox(card)).toEqual(smaller);
});

it("resizes the list, which starts at the right edge, from its bottom right corner", async () => {
  ({ cleanup } = await renderSurface(log));
  await listButton.click();
  const before = readBox(list);
  await drag(corner, -40, 90);
  await expect
    .poll(() => readBox(list))
    .toEqual({ ...before, height: before.height + 90, width: before.width - 40 });
});

it("keeps the size when the card is moved", async () => {
  await renderThread();
  await drag(corner, 60, 50);
  const { height, width, x, y } = readBox(card);
  await drag(card.getByRole("heading").first(), -100, -40);
  await expect.poll(() => readBox(card)).toEqual({ height, width, x: x - 100, y: y - 40 });
});

it("grows back from the edges of the diagram, and stops at the smallest size", async () => {
  await renderThread();
  await drag(corner, 700, 600);
  await expect.poll(() => readBox(card)).toEqual({ height: 536, width: 840, x: 52, y: 56 });
  await drag(corner, -800, -700);
  await expect.poll(() => readBox(card)).toEqual({ height: 120, width: 260, x: 52, y: 56 });
});

it("stays below the scrolling part, so that a scrollbar never covers it", async () => {
  await renderThread(log.replace("質問", "質問です。".repeat(400)));
  const body = findBody();
  expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
  const { bottom } = body.getBoundingClientRect();
  expect(corner.element().getBoundingClientRect().top).toBeGreaterThanOrEqual(bottom);
  const before = readBox(corner);
  body.scrollTo(0, 200);
  await expect.poll(() => body.scrollTop).toBe(200);
  expect(readBox(corner)).toEqual(before);
});

it("returns to the first size on a double click", async () => {
  await renderThread();
  const before = readBox(card);
  await drag(corner, 100, 80);
  await expect.poll(() => readBox(card).height).toBe(before.height + 80);
  await corner.dblClick();
  await expect.poll(() => readBox(card)).toEqual(before);
});

it("remembers the width but fits the height to the content after closing", async () => {
  await renderThread();
  const before = readBox(card);
  await drag(corner, 100, 80);
  await page.getByRole("button", { name: "コメントを閉じる" }).click();
  await openThread();
  await expect.poll(() => readBox(card).width).toBe(before.width + 100);
  expect(readBox(card).height).toBe(before.height);
});

it("fits the list to its content after the height of a thread was changed", async () => {
  ({ cleanup } = await renderSurface(log));
  await listButton.click();
  const automatic = readBox(list);
  await page.getByRole("button", { name: /質問/u }).click();
  const { height } = readBox(card);
  await drag(corner, 0, 150);
  await expect.poll(() => readBox(card).height).toBe(height + 150);
  await listButton.click();
  await expect.poll(() => readBox(list)).toEqual(automatic);
});

it("keeps the focus and the text being written while resizing", async () => {
  await renderThread();
  const input = page.getByRole("textbox", { name: "返信する" });
  await input.fill("書きかけ");
  await drag(corner, 50, 50);
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveValue("書きかけ");
});

it("resizes with the arrow keys", async () => {
  await renderThread();
  const before = readBox(card);
  corner.element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .poll(() => readBox(card))
    .toEqual({ ...before, height: before.height + 20, width: before.width + 20 });
});

it("does not offer the corner or keep the height on a narrow screen", async () => {
  await renderThread();
  const { height } = readBox(card);
  await drag(corner, 0, 150);
  await expect.poll(() => readBox(card).height).toBe(height + 150);
  await page.viewport(390, 800);
  await expect.element(corner).not.toBeInTheDocument();
  expect(readBox(card).height).toBeLessThan(height + 100);
});
