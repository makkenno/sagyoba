import { afterEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { cleanUp, render } from "./markdown-editor-test-view";

afterEach(cleanUp);

const option = page.getByRole("option", { name: "表2列×2行" });
const emptyTable = "|  |  |\n| --- | --- |\n|  |  |";

it.each(["/", "/表", "／ひょう", "/Tab"])("makes an empty table from %s", async (typed) => {
  const { placeCaret, readSaved } = await render("");
  placeCaret("|");
  await userEvent.keyboard(typed);
  await expect.element(option).toBeVisible();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("textbox", { name: "セルの中身" })).toHaveFocus();
  await userEvent.keyboard("名前{Tab}数{Tab}りんご");
  await expect.poll(readSaved).toContain("| 名前 | 数 |\n| --- | --- |\n| りんご |  |");
});

it("keeps the table apart from the text around it, and undoes it at once", async () => {
  const { placeCaret, readSaved } = await render("前\n\n後");
  placeCaret("前\n|");
  await userEvent.keyboard("/表");
  await option.click();
  await expect.poll(readSaved).toBe(`前\n\n${emptyTable}\n\n後`);
  await expect.element(page.getByRole("textbox", { name: "セルの中身" })).toHaveFocus();
  await userEvent.keyboard("{ControlOrMeta>}z{/ControlOrMeta}");
  await expect.poll(readSaved).toBe("前\n/表\n後");
});

it("keeps the text after Escape", async () => {
  const { placeCaret, readMarked } = await render("");
  placeCaret("|");
  await userEvent.keyboard("/表");
  await expect.element(option).toBeVisible();
  await userEvent.keyboard("{Escape}{Enter}");
  expect(readMarked()).toBe("/表\n|");
});

it.each(["```\n|\n```", "文|", "/usr|"])("shows nothing in %s", async (marked) => {
  const { placeCaret, readMarked } = await render(marked.replace("|", ""));
  placeCaret(marked);
  await userEvent.keyboard("/");
  expect(readMarked()).toBe(marked.replace("|", "/|"));
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
});
