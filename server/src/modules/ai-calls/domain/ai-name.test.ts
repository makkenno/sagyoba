import { describe, expect, it } from "vite-plus/test";
import { AiNameSchema } from "#shared/values.ts";
import { toFreeName } from "./ai-name.ts";

const toNames = (...names: readonly string[]) => names.map((name) => AiNameSchema.parse(name));

describe("AI names", () => {
  it("numbers the second and later AI of the same kind", () => {
    expect(toFreeName("claude", toNames("Codex"))).toBe("Claude");
    expect(toFreeName("claude", toNames("Claude", "Claude2"))).toBe("Claude3");
    expect(toFreeName("codex", toNames("Codex", "Codex3"))).toBe("Codex2");
    expect(toFreeName("gemini", toNames("Claude"))).toBe("Gemini");
  });
});
