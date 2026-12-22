import { expect, it } from "vite-plus/test";
import { isMentioned, toMentionPattern } from "./mentions.ts";
import { AiNameSchema, CommentTextSchema } from "./values.ts";

it.each([
  ["@Haru 直して", true],
  ["これは@haruさんにお願い", true],
  ["@Haruka と @Haru に", true],
  ["@Haruka 直して", false],
  ["mail@haru.example", false],
  ["Haru 直して", false],
])("finds a call by name in %s", (text, expected) => {
  expect(isMentioned(CommentTextSchema.parse(text), AiNameSchema.parse("Haru"))).toBe(expected);
});

it.each([
  ["これは@claudeさんに", "@claude"],
  ["@Claude2 直して", "@Claude2"],
  ["@C++ (x) 直して", "@C++ (x)"],
  ["@media", undefined],
])("cuts out the call as written in %s", (text, expected) => {
  const names = ["Claude", "Claude2", "C++", "C++ (x)"].map((name) => AiNameSchema.parse(name));
  expect(toMentionPattern(names).exec(text)?.[0]).toBe(expected);
});
