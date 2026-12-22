import { describe, expect, it } from "vite-plus/test";
import { readCodexActivity, readGeminiActivity } from "./ai-activity.ts";

const started = (item: object) => readCodexActivity({ item, type: "item.started" });

const toStep = (state: string) => ({
  event: "step_update",
  step_update: {
    state,
    step_type: "tool",
    tool_info: { name: "run_command", parameters: { CommandLine: "ls /" } },
  },
});

/** 出来事の形は、本物の codex と agy の出力から写した。 */
describe("activity of AI", () => {
  it("reads what Codex does", () => {
    expect(
      started({ command: `/bin/zsh -lc "ls / && sed -n '1p' a"`, type: "command_execution" }),
    ).toStrictEqual({ action: "run", detail: "ls / && sed -n '1p' a" });
    expect(
      started({ changes: [{ kind: "add", path: "/work/note.txt" }], type: "file_change" }),
    ).toStrictEqual({ action: "edit", detail: "note.txt" });
    expect(started({ query: "", type: "web_search" })).toStrictEqual({
      action: "web",
      detail: undefined,
    });
    expect(
      readCodexActivity({
        item: { text: "調べます", type: "agent_message" },
        type: "item.completed",
      }),
    ).toStrictEqual({ action: "say", detail: "調べます" });
  });

  it("ignores what is not work", () => {
    expect(started({ message: "x", type: "error" })).toBeUndefined();
    expect(readCodexActivity("読めない行")).toBeUndefined();
  });

  it("reads the tools that Gemini starts, and not their end", () => {
    expect(readGeminiActivity(toStep("ACTIVE"))).toStrictEqual({ action: "run", detail: "ls /" });
    expect(readGeminiActivity(toStep("DONE"))).toBeUndefined();
  });
});
