import { describe, expect, it } from "vite-plus/test";
import { importHtmlDocument } from "./html-document";

describe("importHtmlDocument", () => {
  it.each([
    ["<title>A &amp; B</title>", "A & B"],
    ["<TITLE lang='ja'>\n 注文の\n 説明 </TITLE>", "注文の 説明"],
    ["<title> </title>", "インポートしたHTML"],
    ["<h1>見出しだけ</h1>", "インポートしたHTML"],
  ])("reads the title of %j", (text, title) => {
    expect(importHtmlDocument(text)).toMatchObject({ text, title, type: "html" });
  });
});
