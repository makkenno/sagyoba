import { execFileSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { readDiffFiles, readDiffSource } from "#shared/diff-text.ts";
import { diffGuide } from "../../src/modules/guide/domain/diff-guide.ts";

let directory = "";
let repo = "";

const git = (...args: readonly string[]) =>
  execFileSync(
    "git",
    ["-C", repo, "-c", "user.name=t", "-c", "user.email=t@example.com", ...args],
    { encoding: "utf-8" },
  ).trim();

const commit = async (text: string) => {
  await writeFile(path.join(repo, "a.ts"), text);
  git("add", ".");
  git("commit", "-qm", "x", "--no-gpg-sign");
  return git("rev-parse", "HEAD");
};

/** 説明書に書いてあるコマンド。 */
const readCommand = () =>
  diffGuide
    .split("\n")
    .filter((line) => line.startsWith("    "))
    .join("\n");

/** 説明書のコマンドを、書いてあるとおりに動かす。 */
const run = (base: string, head: string) => {
  const command = readCommand()
    .replaceAll("<url>", "https://github.com/o/r/pull/123")
    .replaceAll("<repo>", repo)
    .replaceAll("<base>", base)
    .replaceAll("<head>", head);
  execFileSync("/bin/sh", ["-c", command], {
    cwd: directory,
    env: { ...process.env, PATH: `${path.join(directory, "bin")}:${process.env.PATH ?? ""}` },
    stdio: "pipe",
  });
};

describe.skipIf(process.platform === "win32")("the steps to make a diff file", () => {
  beforeEach(async () => {
    directory = await mkdtemp(path.join(os.tmpdir(), "diff-guide-"));
    repo = path.join(directory, "my repo");
    await mkdir(repo);
    await mkdir(path.join(directory, "bin"));
    git("init", "-q");
    // 本物の gh の代わり。--jq の式を受け取れたことを確かめ、題名と URL を返す。
    const gh = path.join(directory, "bin/gh");
    await writeFile(
      gh,
      String.raw`#!/bin/sh
case "$*" in
  *'--jq "# title: \(.title | gsub("\\s+"; " "))\n# pr: \(.url)"') ;;
  *) exit 1 ;;
esac
printf '%s\n' '# title: $(echo ran) fast' '# pr: https://github.com/o/r/pull/123'
`,
    );
    await chmod(gh, 0o755);
  });
  afterEach(async () => {
    await rm(directory, { force: true, recursive: true });
  });

  it("make a file that the page can read, whatever the settings of git are", async () => {
    const base = await commit("const a = 1;\n");
    const head = await commit("const a = 2;\n");
    git("config", "color.ui", "always");
    git("config", "diff.noprefix", "true");
    run(base, head);
    const text = await readFile(path.join(directory, "PR-123.diff"), "utf-8");
    expect(readDiffSource(text)).toStrictEqual({
      base,
      head,
      pr: "https://github.com/o/r/pull/123",
      repo,
      title: "$(echo ran) fast",
    });
    expect(readDiffFiles(text)).toMatchObject([{ addedCount: 1, path: "a.ts", removedCount: 1 }]);
    expect(text).toContain("diff --git a/a.ts b/a.ts");
  });

  it("do not overwrite a file that is there, because comments point at its lines", async () => {
    const base = await commit("const a = 1;\n");
    const head = await commit("const a = 2;\n");
    const file = path.join(directory, "PR-123.diff");
    await writeFile(file, "old");
    expect(() => {
      run(base, head);
    }).toThrow("Command failed");
    await expect(readFile(file, "utf-8")).resolves.toBe("old");
  });

  it("do not leave a broken file when a commit is missing", async () => {
    const base = await commit("const a = 1;\n");
    expect(() => {
      run(base, "0".repeat(40));
    }).toThrow("Command failed");
    await expect(readdir(directory)).resolves.not.toContain("PR-123.diff");
  });
});
