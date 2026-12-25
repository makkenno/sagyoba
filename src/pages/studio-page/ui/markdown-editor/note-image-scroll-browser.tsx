import { afterEach, expect, it } from "vite-plus/test";
import { cleanUp, find, render } from "./markdown-editor-test-view";

afterEach(() => {
  cleanUp();
});

function toImage(index: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="2500"><rect width="400" height="2500" fill="rgb(${index * 40},120,160)"/></svg>`;
  return `![画像${index}](data:image/svg+xml;base64,${btoa(svg)})`;
}

const nextFrame = () =>
  new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });

/** 少しずつ端まで進み、頼んだ位置からのずれを返す。 */
async function scrollToEnd(
  scroller: HTMLElement,
  step: number,
  moved: readonly number[] = [],
): Promise<readonly number[]> {
  const before = scroller.scrollTop;
  scroller.scrollTop += step;
  const asked = scroller.scrollTop;
  if (asked === before || moved.length === 80) return moved;
  await nextFrame();
  await nextFrame();
  return scrollToEnd(scroller, step, [...moved, Math.abs(scroller.scrollTop - asked)]);
}

it("does not move the note by itself while scrolling back over images", async () => {
  const parts = [0, 1, 2].map((index) => `${"文\n\n".repeat(8)}${toImage(index)}`);
  const { container } = await render(`${parts.join("\n\n")}\n\n${"文\n\n".repeat(30)}`);
  const scroller = find(container, ".cm-scroller");
  await expect.poll(() => scroller.scrollHeight).toBeGreaterThan(2500);

  // 画像を一度ずつ出しながら、いちばん下まで進む。
  await scrollToEnd(scroller, 200);
  expect(scroller.scrollTop).toBeGreaterThan(7500);

  const moved = await scrollToEnd(scroller, -200);
  expect(Math.max(...moved)).toBeLessThan(2);
  expect(scroller.scrollTop).toBe(0);
});
