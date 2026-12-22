import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import en from "./en.json";

function loadLanguage(setting: string) {
  vi.resetModules();
  vi.stubGlobal("localStorage", { getItem: () => setting });
  return import("./index");
}

/** 値が入る所の番号。 */
function toPlaces(text: string): string {
  return ["0", "1", "2", "3"]
    .filter((index) => new RegExp(`\\{${index}[|}]`, "u").test(text))
    .join(" ");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("texts of the screen", () => {
  it("shows the chosen language and fills in the values", async () => {
    const japanese = await loadLanguage("ja");
    expect(japanese.t("{0}を削除", "図")).toBe("図を削除");
    const english = await loadLanguage("en");
    expect(english.t("{0}を削除", "node")).toBe("Delete node");
    expect(english.t("{0} 個の状態をコピーしました", 1)).toBe("Copied 1 state");
    expect(english.t("{0} 個の状態をコピーしました", 2)).toBe("Copied 2 states");
  });

  it("keeps every value of the Japanese text in English", () => {
    for (const [japanese, english] of Object.entries(en)) {
      expect({ japanese, places: toPlaces(english) }).toStrictEqual({
        japanese,
        places: toPlaces(japanese),
      });
      expect(english).not.toMatch(/[ぁ-んァ-ヶ一-龠]/u);
    }
  });
});
