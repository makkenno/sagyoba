import { afterEach, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { renderSurface } from "./comment-surface-test-render";

let cleanup = () => {};
afterEach(() => {
  cleanup();
});

it("marks the list button and only the row that AI is working on", async () => {
  const log = [
    '{"by":"user","id":"t","on":"api","text":"直して"}',
    '{"by":"user","id":"u","text":"これは後で"}',
    '{"by":"ai","name":"Ren","read":"t"}',
  ].join("\n");
  const surface = await renderSurface(log);
  ({ cleanup } = surface);
  const button = page.getByRole("button", {
    name: "コメントの一覧（未解決 2件）、Ren が対応しています",
  });
  await expect.element(button).toBeVisible();
  expect(button.element().querySelector(".comment-pin-working")).not.toBeNull();
  // 角からはみ出す点を、ボタンが切り取らない。
  expect(getComputedStyle(button.element()).overflow).toBe("visible");

  await button.click();
  await expect.element(page.getByLabelText("Ren が対応しています", { exact: true })).toBeVisible();
  const rows = [...document.querySelectorAll(".comment-list-row")];
  expect(rows.map((row) => row.querySelector(".diagram-list-working") !== null)).toEqual([
    false,
    true,
  ]);

  surface.update(`${log}\n{"by":"ai","name":"Ren","reply":"t","text":"直しました"}`);
  await expect
    .element(page.getByRole("button", { name: "コメントの一覧（未解決 2件）", exact: true }))
    .toBeVisible();
  expect(document.querySelector(".comment-list .diagram-list-working")).toBeNull();
});
