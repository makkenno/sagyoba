import { describe, expect, it } from "vite-plus/test";
import { readSystemLanguage } from "../../src/adapters/system-language.ts";

describe("system language", () => {
  it.each([
    { environment: { LANG: "ja_JP.UTF-8" }, language: "ja" },
    { environment: { LANG: "ja" }, language: "ja" },
    { environment: { LANG: "en_US.UTF-8" }, language: "en" },
    { environment: { LANG: "C.UTF-8" }, language: "en" },
    { environment: { LANG: "ja_JP.UTF-8", LC_ALL: "en_US.UTF-8" }, language: "en" },
    { environment: { LANG: "en_US.UTF-8", LC_ALL: "", LC_MESSAGES: "ja_JP" }, language: "ja" },
  ])("reads $environment as $language", ({ environment, language }) => {
    expect(readSystemLanguage(environment)).toBe(language);
  });
});
