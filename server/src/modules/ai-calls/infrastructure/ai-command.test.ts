import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { findCommand, toLaunch } from "./ai-command.ts";

const npm = String.raw`C:\Users\a b\AppData\Roaming\npm`;

const findOnWindows = (files: readonly string[]) =>
  findCommand("codex", "win32", (file) => files.includes(file));

describe("finding the command of an AI on Windows", () => {
  beforeEach(() => {
    vi.stubEnv("USERPROFILE", "");
    vi.stubEnv("LOCALAPPDATA", "");
    vi.stubEnv("APPDATA", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("finds what npm installed, and prefers an .exe in the same folder", () => {
    vi.stubEnv("PATH", String.raw`C:\Windows;"${npm}"`);
    const shim = String.raw`${npm}\codex.cmd`;
    const program = String.raw`${npm}\codex.exe`;
    expect(findOnWindows([shim])).toBe(shim);
    expect(findOnWindows([shim, program])).toBe(program);
    expect(findOnWindows([String.raw`${npm}\codex`])).toBeUndefined();
  });

  it.each([
    ["claude", String.raw`C:\Users\a b\.local\bin\claude.exe`],
    ["codex", String.raw`C:\Users\a b\AppData\Local\Programs\OpenAI\Codex\bin\codex.exe`],
    ["agy", String.raw`C:\Users\a b\AppData\Local\agy\bin\agy.exe`],
    ["codex", String.raw`${npm}\codex.cmd`],
    ["claude", String.raw`C:\Users\a b\AppData\Local\Microsoft\WinGet\Links\claude.exe`],
  ])("finds %s where its installer puts it, after PATH: %s", (command, installed) => {
    vi.stubEnv("PATH", String.raw`C:\tools`);
    vi.stubEnv("USERPROFILE", String.raw`C:\Users\a b`);
    vi.stubEnv("LOCALAPPDATA", String.raw`C:\Users\a b\AppData\Local`);
    vi.stubEnv("APPDATA", String.raw`C:\Users\a b\AppData\Roaming`);
    const find = (files: readonly string[]) =>
      findCommand(command, "win32", (file) => files.includes(file));
    const inPath = path.win32.join(String.raw`C:\tools`, `${command}.exe`);
    expect(find([installed])).toBe(installed);
    expect(find([installed, inPath])).toBe(inPath);
  });

  it("does not look in relative folders, or in ones that cmd.exe would read differently", () => {
    vi.stubEnv("PATH", String.raw`.;bin;;C:\%TEMP%`);
    expect(findCommand("codex", "win32", () => true)).toBeUndefined();
  });
});

describe("starting the command of an AI", () => {
  it("starts a program directly", () => {
    const file = String.raw`C:\bin\claude.exe`;
    expect(toLaunch(file, ["-p", "a & b"])).toStrictEqual({
      args: ["-p", "a & b"],
      command: file,
      isVerbatim: false,
    });
  });

  it("starts a .cmd file through cmd.exe", () => {
    const launch = toLaunch(String.raw`${npm}\claude.cmd`, ["--model", "claude-opus-5-6[1m]"]);
    expect(launch?.command).toMatch(/\\System32\\cmd\.exe$/u);
    expect(launch).toMatchObject({
      args: ["/d", "/s", "/c", String.raw`""${npm}\claude.cmd" --model claude-opus-5-6[1m]"`],
      isVerbatim: true,
    });
  });

  it.each(["a&calc", "a b", "%PATH%", 'a"b', "a^b", "a|b", "a\nb", ""])(
    "does not pass %j to cmd.exe",
    (argument) => {
      expect(toLaunch(String.raw`C:\bin\codex.cmd`, [argument])).toBeUndefined();
    },
  );
});
