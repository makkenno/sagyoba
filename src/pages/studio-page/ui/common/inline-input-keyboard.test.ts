import { describe, expect, it, vi } from "vite-plus/test";
import { handleInlineInputKeyDown } from "./inline-input-keyboard";

describe("inline input keyboard behavior", () => {
  it.each([
    { key: "Enter", isComposing: false, value: "edited", blurs: 1 },
    { key: "Escape", isComposing: false, value: "original", blurs: 1 },
    { key: "Enter", isComposing: true, value: "edited", blurs: 0 },
    { key: "Escape", isComposing: true, value: "edited", blurs: 0 },
    { key: "ArrowLeft", isComposing: false, value: "edited", blurs: 0 },
  ])("handles $key with composition=$isComposing", ({ key, isComposing, value, blurs }) => {
    const valuesOnBlur: string[] = [];
    const input = {
      value: "edited",
      defaultValue: "original",
      blur: vi.fn<() => void>(() => {
        valuesOnBlur.push(input.value);
      }),
    };
    handleInlineInputKeyDown({ key, nativeEvent: { isComposing }, currentTarget: input });
    expect(input.value).toBe(value);
    expect(input.blur).toHaveBeenCalledTimes(blurs);
    expect(valuesOnBlur).toEqual(Array.from({ length: blurs }, () => value));
  });
});
