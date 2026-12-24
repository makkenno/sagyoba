import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent, type Locator } from "vite-plus/test/browser/context";
import { renderSurface } from "./comment-surface-test-render";

const log = '{"by":"user","id":"t","on":"api","text":"質問"}';
const card = page.getByRole("region", { name: "コメント: 注文API" });
const grip = card.getByTitle("引くと動かせます。閉じると元の位置に戻ります。");
const list = page.getByRole("region", { name: "コメント: 一覧" });
const whole = page.getByRole("region", { name: "コメント: 全体" });
const listButton = page.getByRole("button", { name: /コメントの一覧/u });
const closeButton = page.getByRole("button", { name: "コメントを閉じる" });
let cleanup = () => {};

beforeEach(async () => {
  window.localStorage.clear();
  await page.viewport(1200, 800);
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  window.localStorage.clear();
});

function readPlace(target: Locator) {
  const { left, top } = target.element().getBoundingClientRect();
  const surface = target.element().closest(".comment-surface")?.getBoundingClientRect();
  return { x: Math.round(left - (surface?.left ?? 0)), y: Math.round(top - (surface?.top ?? 0)) };
}

function readGap(target: Locator) {
  const { bottom, right } = target.element().getBoundingClientRect();
  const surface = target.element().closest(".comment-surface")?.getBoundingClientRect();
  return {
    x: Math.round((surface?.right ?? 0) - right),
    y: Math.round((surface?.bottom ?? 0) - bottom),
  };
}

async function drag(target: Locator, x: number, y: number) {
  await dragHandle(target.getByRole("heading").first(), x, y);
}

async function dragHandle(handle: Locator, x: number, y: number) {
  await userEvent.dragAndDrop(handle, handle, {
    force: true,
    sourcePosition: { x: 5, y: 5 },
    targetPosition: { x: 5 + x, y: 5 + y },
  });
}

async function openThread() {
  await listButton.click();
  await page.getByRole("button", { name: /質問/u }).click();
  await expect.element(card).toBeVisible();
}

async function openDraft() {
  page.getByRole("button", { exact: true, name: "注文API" }).element().focus();
  await userEvent.keyboard("c");
  await expect.element(card).toBeVisible();
}

async function openList() {
  if (list.query() === null) await listButton.click();
  await expect.element(list).toBeVisible();
}

async function openWhole() {
  await openList();
  await page.getByRole("button", { name: /全部のこと/u }).click();
  await expect.element(whole).toBeVisible();
}

async function renderThread() {
  const surface = await renderSurface(log);
  ({ cleanup } = surface);
  await openThread();
  return surface;
}

it("moves the card by the dragged distance and leaves it there when the element moves", async () => {
  const { node } = await renderThread();
  const { x, y } = readPlace(card);
  await drag(card, -200, 60);
  await expect.poll(() => readPlace(card)).toEqual({ x: x - 200, y: y + 60 });

  node.element().setAttribute("style", "height:60px;left:20px;position:absolute;top:20px");
  await new Promise((resolve) => {
    setTimeout(resolve, 100);
  });
  expect(readPlace(card)).toEqual({ x: x - 200, y: y + 60 });
});

it("moves the card by its grip", async () => {
  await renderThread();
  const { x, y } = readPlace(card);
  await expect.element(grip).toBeVisible();
  await dragHandle(grip, -200, 60);
  await expect.poll(() => readPlace(card)).toEqual({ x: x - 200, y: y + 60 });
});

it("stays inside the diagram, and follows the pointer again when it comes back", async () => {
  await renderThread();
  const before = readPlace(card);
  const title = card.getByRole("heading").first().element();
  const { x, y } = title.getBoundingClientRect();
  vi.spyOn(HTMLElement.prototype, "setPointerCapture").mockReturnValue();
  const dispatchPointer = (type: string, distance: number) => {
    const point = { clientX: x + distance, clientY: y + distance };
    const init = { bubbles: true, button: 0, isPrimary: true, pointerId: 1, ...point };
    title.dispatchEvent(new PointerEvent(type, init));
  };
  dispatchPointer("pointerdown", 0);
  dispatchPointer("pointermove", 3000);
  await expect.poll(() => readGap(card)).toEqual({ x: 8, y: 8 });
  dispatchPointer("pointermove", -20);
  await expect.poll(() => readPlace(card)).toEqual({ x: before.x - 20, y: before.y - 20 });
  dispatchPointer("pointerup", -20);
});

it("keeps the place and the focus from a draft to its thread", async () => {
  const { cleanup: clean, node, update } = await renderSurface("");
  cleanup = clean;
  node.element().focus();
  await userEvent.keyboard("c");
  const input = page.getByRole("textbox", { name: "コメントを書く" });
  await input.fill("これは？");
  const { x, y } = readPlace(card);
  await drag(card, -150, 40);
  const moved = { x: x - 150, y: y + 40 };
  await expect.poll(() => readPlace(card)).toEqual(moved);
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveValue("これは？");

  await userEvent.keyboard("{Enter}");
  update('{"by":"user","id":"new","on":"api","text":"これは？"}');
  await expect.element(page.getByRole("textbox", { name: "返信する" })).toBeVisible();
  await expect.poll(() => readPlace(card)).toEqual(moved);
});

it.each([
  ["the close button", () => closeButton.click()],
  ["Escape", () => userEvent.keyboard("{Escape}")],
])("returns to the automatic place after closing with %s", async (_, close) => {
  await renderThread();
  const automatic = readPlace(card);
  await drag(card, -200, 60);
  await expect.poll(() => readPlace(card)).not.toEqual(automatic);
  await close();
  await expect.element(card).not.toBeInTheDocument();
  await openThread();
  await expect.poll(() => readPlace(card)).toEqual(automatic);
});

it("does not take the place over to a card on another element", async () => {
  const lineLog = `${log}\n{"by":"user","id":"l","on":{"from":"api","label":"保存","to":"api"},"text":"線"}`;
  ({ cleanup } = await renderSurface(lineLog));
  const lineCard = page.getByRole("region", { name: /^コメント: 保存/u });
  const linePin = page.getByRole("button", { name: /^保存.*のコメント/u });
  await linePin.click();
  await expect.element(lineCard).toBeVisible();
  const automatic = readPlace(lineCard);
  await closeButton.click();

  await page.getByRole("button", { name: /^注文APIのコメント/u }).click();
  await drag(card, 0, -150);
  await linePin.click();
  await expect.poll(() => readPlace(lineCard)).toEqual(automatic);
});

it.each([
  {
    from: "a draft",
    moved: card,
    openMoved: openDraft,
    openNext: openList,
    shown: list,
    to: "the list",
  },
  {
    from: "a thread",
    moved: card,
    openMoved: openThread,
    openNext: openList,
    shown: list,
    to: "the list",
  },
  {
    from: "a thread on the whole",
    moved: whole,
    openMoved: openWhole,
    openNext: openList,
    shown: list,
    to: "the list",
  },
  {
    from: "the list",
    moved: list,
    openMoved: openList,
    openNext: openWhole,
    shown: whole,
    to: "a thread on the whole",
  },
  {
    from: "a thread",
    moved: card,
    openMoved: openThread,
    openNext: openWhole,
    shown: whole,
    to: "a thread on the whole",
  },
])(
  "does not take the place over from $from to $to",
  async ({ moved, openMoved, openNext, shown }) => {
    ({ cleanup } = await renderSurface(`${log}\n{"by":"user","id":"w","text":"全部のこと"}`));
    await openNext();
    const automatic = readPlace(shown);
    await closeButton.click();

    await openMoved();
    const { x, y } = readPlace(moved);
    await drag(moved, -200, 60);
    await expect.poll(() => readPlace(moved)).toEqual({ x: x - 200, y: y + 60 });
    await openNext();
    await expect.poll(() => readPlace(shown)).toEqual(automatic);
  },
);

it("keeps following its element when only pressed", async () => {
  const { node } = await renderThread();
  const { x, y } = readPlace(card);
  await card.getByRole("heading").first().click();
  expect(readPlace(card)).toEqual({ x, y });
  node
    .element()
    .setAttribute("style", "height:60px;left:300px;position:absolute;top:150px;width:120px");
  await expect.poll(() => readPlace(card)).toEqual({ x, y: y - 50 });
});

it("does not move or show the grip on a narrow screen", async () => {
  await page.viewport(390, 800);
  await renderThread();
  await expect.element(grip).not.toBeVisible();
  const before = readPlace(card);
  await drag(card, 40, -200);
  await new Promise((resolve) => {
    setTimeout(resolve, 100);
  });
  expect(readPlace(card)).toEqual(before);
});

it("stays where it was moved to when its element is gone", async () => {
  const { update } = await renderThread();
  const { x, y } = readPlace(card);
  await drag(card, -200, 60);
  await expect.poll(() => readPlace(card)).toEqual({ x: x - 200, y: y + 60 });
  update(log.replace("api", "消えた箱"));
  const lostCard = page.getByRole("region", { name: "コメント: 消えた箱（見つかりません）" });
  await expect.element(lostCard).toBeVisible();
  await expect.poll(() => readPlace(lostCard)).toEqual({ x: x - 200, y: y + 60 });
});

it("moves the list from the right edge, and then widens it to the right", async () => {
  ({ cleanup } = await renderSurface(log));
  await listButton.click();
  const { x, y } = readPlace(list);
  expect(readGap(list).x).toBe(12);
  await drag(list, -300, 100);
  await expect.poll(() => readPlace(list)).toEqual({ x: x - 300, y: y + 100 });

  page.getByRole("button", { name: "コメントの幅を変える" }).element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.poll(() => list.element().getBoundingClientRect().width).toBe(340);
  expect(readPlace(list)).toEqual({ x: x - 300, y: y + 100 });
});
