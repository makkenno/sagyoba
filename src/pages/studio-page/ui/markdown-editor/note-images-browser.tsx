import { afterEach, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { cleanUp, find, render } from "./markdown-editor-test-view";

const pixel =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const linkPattern = /!\[画面\.png\]\(\.sagyoba\/images\/[\w-]+\.png\)/u;

afterEach(() => {
  cleanUp();
});

function toData(type = "image/png", text?: string) {
  const bytes = Uint8Array.from(atob(pixel), (character) => character.codePointAt(0) ?? 0);
  const data = new DataTransfer();
  data.items.add(new File([bytes], "画面.png", { type }));
  if (text !== undefined) data.setData("text/plain", text);
  return data;
}

function paste(container: HTMLElement, clipboardData: DataTransfer) {
  find(container, ".cm-content").dispatchEvent(
    new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData }),
  );
}

const hideLink = (text: string) => text.replace(linkPattern, "<画像>");

it("saves a pasted image, writes it on its own line, and shows it", async () => {
  const { container, placeCaret, readMarked, readSaved } = await render("前の文後の文");
  placeCaret("前の文|後の文");
  paste(container, toData());

  await expect.poll(() => hideLink(readSaved())).toBe("前の文\n\n<画像>\n\n後の文");
  expect(hideLink(readMarked())).toBe("前の文\n\n<画像>\n\n|後の文");
  const image = page.getByRole("img", { name: "画面.png" });
  await expect.element(image).toHaveAttribute("src", `data:image/png;base64,${pixel}`);
});

it("puts an image in an empty list item", async () => {
  const { container, placeCaret, readSaved } = await render("- 一つ目\n- ");
  placeCaret("- 一つ目\n- |");
  paste(container, toData());
  await expect.poll(() => hideLink(readSaved())).toBe("- 一つ目\n- <画像>\n");
});

it("uses the blank line after the caret", async () => {
  const { container, placeCaret, readMarked } = await render("前の文\n\n後の文");
  placeCaret("前の文|\n\n後の文");
  paste(container, toData());
  await expect.poll(() => hideLink(readMarked())).toBe("前の文\n\n<画像>\n|\n後の文");
});

it("takes a dropped image", async () => {
  const { container, readSaved } = await render("文");
  const { left, top } = find(container, ".cm-line").getBoundingClientRect();
  find(container, ".cm-content").dispatchEvent(
    new DragEvent("drop", {
      bubbles: true,
      cancelable: true,
      clientX: left + 1,
      clientY: top + 5,
      dataTransfer: toData(),
    }),
  );
  await expect.poll(() => hideLink(readSaved())).toBe("<画像>\n\n文");
});

it("uses the text when the clipboard has both text and an image", async () => {
  const { container, placeCaret, readSaved } = await render("");
  placeCaret("|");
  paste(container, toData("image/png", "表の文"));
  await expect.poll(readSaved).toBe("表の文");
});

it("says why an image cannot be pasted, and leaves the note as it is", async () => {
  const { container, placeCaret, readSaved } = await render("文");
  placeCaret("文|");
  paste(container, toData("image/svg+xml"));
  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent("ノートに貼れるのは、1つ 10 MB までの画像（PNG、JPEG、GIF、WebP）です。");
  expect(readSaved()).toBe("文");
  await page.getByRole("button", { name: "閉じる" }).click();
  await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
});

it("shows a saved image in a table, and says when an image is missing", async () => {
  await render(
    "![なし](.sagyoba/images/lost.png)\n\n| 表 |\n| --- |\n| ![中](.sagyoba/images/lost.png) |\n",
  );
  await expect.element(page.getByText("なし（ファイルが見つかりません）")).toBeInTheDocument();
  await expect.element(page.getByText("中（ファイルが見つかりません）")).toBeInTheDocument();
});
