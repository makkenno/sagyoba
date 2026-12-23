import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { parseJson, CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { waitForComments } from "../../src/bootstrap/wait.ts";
import { createFolderComments } from "../../src/bootstrap/workspace.ts";

let directory = "";

const source = `# pr: https://github.com/o/r/pull/12
# repo: /Users/me/shop
# base: aaa
# head: bbb
`;

const text = `${source}diff --git a/src/a.ts b/src/a.ts
--- a/src/a.ts
+++ b/src/a.ts
@@ -4,3 +4,3 @@
 const kept = 1;
-const old = 1;
+const next = 2;
 const last = 3;
`;

const write = async (line: string) => {
  await createFolderComments(directory).appendByPerson({
    name: SyncedFileNameSchema.parse("PR-12.diff"),
    text: CommentLinesSchema.parse(`${line}\n`),
  });
};

/** AI に渡る会話。 */
const readGiven = async () => parseJson(await waitForComments(directory, 0));

describe("comments on the lines of a diff", () => {
  beforeEach(async () => {
    directory = await mkdtemp(path.join(os.tmpdir(), "diff-comments-"));
    await mkdir(path.join(directory, ".sagyoba/comments"), { recursive: true });
    await writeFile(path.join(directory, "PR-12.diff"), text);
    vi.stubEnv("SAGYOBA_CONFIG_DIR", path.join(directory, "config"));
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(directory, { force: true, recursive: true });
  });

  it("gives AI the pull request and the code around the lines", async () => {
    const on = { endLine: 5, endSide: "after", line: 5, path: "src/a.ts", side: "before" };
    await write(JSON.stringify({ by: "user", id: "a", on, text: "なぜ？" }));
    await expect(readGiven()).resolves.toMatchObject({
      diff: {
        base: "aaa",
        head: "bbb",
        lines: [
          "@@ -4,3 +4,3 @@",
          "     4     4  const kept = 1;",
          ">    5       -const old = 1;",
          ">          5 +const next = 2;",
          "     6     6  const last = 3;",
        ].join("\n"),
        pr: "https://github.com/o/r/pull/12",
        repo: "/Users/me/shop",
      },
      on,
    });
  });

  it("gives only the pull request when the comment is on the whole file or the lines are gone", async () => {
    await write('{"by":"user","id":"a","text":"全体は？"}');
    await expect(readGiven()).resolves.not.toHaveProperty("diff.lines");
    await write('{"by":"ai","reply":"a","text":"はい"}');
    await write(
      '{"by":"user","id":"b","on":{"path":"src/a.ts","side":"after","line":99},"text":"ここは？"}',
    );
    const given = await readGiven();
    expect(given).toHaveProperty("diff.pr", "https://github.com/o/r/pull/12");
    expect(given).not.toHaveProperty("diff.lines");
  });

  it("writes out invisible characters and shortens a very large selection", async () => {
    const lines = Array.from({ length: 1000 }, (_, index) =>
      index === 0 ? "+hid\u200Bden" : `+${"x".repeat(index === 1 ? 5000 : 1)}`,
    );
    await writeFile(
      path.join(directory, "PR-12.diff"),
      `--- a/b.ts\n+++ b/b.ts\n@@ -0,0 +1,1000 @@\n${lines.join("\n")}\n`,
    );
    const on = { endLine: 1000, line: 1, path: "b.ts", side: "after" };
    await write(JSON.stringify({ by: "user", id: "a", on, text: "なぜ？" }));
    const given = JSON.stringify(await readGiven());
    expect(given).toContain(String.raw`hid\\u{200b}den`);
    expect(given).toContain("(4500 more characters)");
    expect(given).toContain("(801 more lines)");
    expect(given.length).toBeLessThan(10_000);
  });
});
