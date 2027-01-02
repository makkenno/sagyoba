import { expect, it } from "vite-plus/test";
import { findInText } from "./find-in-text";

const read = (text: string, words: string) =>
  findInText(text, words).map(({ from, to }) => text.slice(from, to));

it.each([
  ["Order と ORDER", "order", ["Order", "ORDER"]],
  ["a.b と axb", "a.b", ["a.b"]],
  [
    "(1) [x] {y} a|b \\ $ ^ * + ? /",
    "(1) [x] {y} a|b \\ $ ^ * + ? /",
    ["(1) [x] {y} a|b \\ $ ^ * + ? /"],
  ],
  ["- [ ] a-b", "a-b", ["a-b"]],
  ["ああああ", "ああ", ["ああ", "ああ"]],
  ["絵文字👍です", "👍", ["👍"]],
  ["文", "", []],
  ["文", "ない", []],
])("finds words in %j: %j", (text, words, found) => {
  expect(read(text, words)).toEqual(found);
});

it("finds words whose marks are kept in the other way, at their own place", () => {
  const split = "ガイド".normalize("NFD");
  expect(findInText(`前${split}後`, "ガイド")).toEqual([{ from: 1, to: 1 + split.length }]);
  expect(findInText("前ガイド後", split)).toEqual([{ from: 1, to: 4 }]);
});

it("finds a character that turns into another one when it is normalized", () => {
  const variant = "\u{FA10}";
  expect(variant.normalize("NFC")).not.toBe(variant);
  expect(read(`貝${variant}`, variant)).toEqual([variant]);
});
