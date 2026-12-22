import { describe, expect, it, vi } from "vite-plus/test";
import { copyText, type TextClipboard } from "./copy-text";

describe("copyText", () => {
  it("writes text to clipboard", async () => {
    const clipboard: TextClipboard = {
      writeText: vi.fn<(_: string) => Promise<void>>().mockResolvedValue(),
    };

    await copyText("flowchart TB", clipboard);

    expect(clipboard.writeText).toHaveBeenCalledWith("flowchart TB");
  });

  it("rejects empty text", async () => {
    const clipboard: TextClipboard = {
      writeText: vi.fn<(_: string) => Promise<void>>().mockResolvedValue(),
    };

    await expect(copyText("", clipboard)).rejects.toThrow("空のテキストはコピーできません。");
    expect(clipboard.writeText).not.toHaveBeenCalled();
  });
});
