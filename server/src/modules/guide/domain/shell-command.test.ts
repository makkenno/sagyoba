import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vite-plus/test";
import { ShellWordSchema, toNodeCommand } from "./shell-command.ts";

const script = "process.stdout.write(JSON.stringify(process.argv.slice(1)))";

const toCommand = (words: readonly string[], platform: NodeJS.Platform) =>
  toNodeCommand(
    words.map((word) => ShellWordSchema.parse(word)),
    platform,
  );

describe("shell command", () => {
  it
    .skipIf(process.platform === "win32")
    .each([
      "/tmp/$(echo ran)",
      "/tmp/`echo ran`",
      "/tmp/it's $HOME",
      "/tmp/'; echo ran; '",
      String.raw`/tmp/a "b" \c 図`,
    ])("passes %s to the command as it is", (folder) => {
    const command = toCommand(["-e", script, folder], process.platform);
    expect(
      JSON.parse(execFileSync("/bin/sh", ["-c", command], { encoding: "utf-8" })),
    ).toStrictEqual([folder]);
  });

  it("uses double quotes on Windows", () => {
    expect(toCommand(["a b"], "win32")).toBe('node "a b"');
  });

  it.each(["C:\\$(calc)", "C:\\`calc`", "C:\\%PATH%", "C:\\a\u201D; calc; \u201C"])(
    "refuses %s on Windows",
    (folder) => {
      expect(() => toCommand([folder], "win32")).toThrow("Windows");
    },
  );

  it("refuses a line break", () => {
    expect(() => toCommand(["/tmp/a\nb"], "darwin")).toThrow("line break");
  });
});
