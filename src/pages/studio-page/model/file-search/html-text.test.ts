import { describe, expect, it } from "vite-plus/test";
import { findHtmlOffset, toHtmlText } from "./html-text";

const html = `<style>
.a { color: red }
</style>
<p
 title="りんご">甘い<b>りん</b>ご</p><p>A &amp; B</p>

<hr>`;

describe("html text", () => {
  it("keeps only what people read, on the same lines", () => {
    expect(toHtmlText(html).split("\n")).toStrictEqual(["", "", "", "", "甘いりんごA & B", "", ""]);
  });

  it.each([
    ["a word over a tag", 5, ["りんご"], "りん</b>"],
    ["the first of the words", 5, ["b", "a"], "A &amp;"],
    ["the start of the text without the word", 5, ["みかん"], "甘い"],
    ["the start of the text without any words", 5, [], "甘い"],
  ] as const)("finds %s", (_what, lineNumber, words, start) => {
    const offset = findHtmlOffset(html, lineNumber, words);
    expect(html.slice(offset).startsWith(start)).toBe(true);
  });

  it.each([2, 6, 7, 8])("finds nothing in line %i, which has no text", (lineNumber) => {
    expect(findHtmlOffset(html, lineNumber, ["りんご"])).toBeUndefined();
  });
});
