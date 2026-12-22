import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { addTutorials } from "../../src/bootstrap/first-run.ts";
import { createSyncKey } from "../../src/adapters/sync-key.ts";
import { startFileSync } from "../../src/bootstrap/start-file-sync.ts";
import { wait } from "../../src/bootstrap/wait.ts";
import { createWorkspace } from "../../src/bootstrap/workspace.ts";
import { DocumentTextSchema } from "../../src/shared/values.ts";

let root = "";

let directory = "";

let outside = "";

const internal = (...names: readonly string[]) => path.join(directory, ".sagyoba", ...names);

const start = async () => {
  const stop = await startFileSync({
    cliPath: "/cli.js",
    directory,
    httpServer: createServer(),
    key: createSyncKey(),
    onError: () => {},
  });
  stop();
};

describe("a folder with planted links", () => {
  beforeEach(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), "linked-folder-"));
    directory = path.join(root, "folder");
    outside = path.join(root, "outside");
    await mkdir(directory);
    await mkdir(outside);
    await writeFile(path.join(outside, "secret.txt"), "before");
  });

  afterEach(async () => {
    await rm(root, { force: true, recursive: true });
  });

  it("does not open when .sagyoba is a link", async () => {
    await symlink(outside, path.join(directory, ".sagyoba"));
    await expect(start()).rejects.toThrow(".sagyoba");
    await expect(addTutorials(directory, "en")).rejects.toThrow(".sagyoba");
    await expect(wait(directory, { timeout: "0" })).rejects.toThrow(".sagyoba");
    await expect(readdir(outside)).resolves.toStrictEqual(["secret.txt"]);
  });

  it.each(["comments", "answers", "trash", "presence"])(
    "does not open when .sagyoba/%s is a link",
    async (name) => {
      await mkdir(internal());
      await symlink(outside, internal(name));
      await expect(start()).rejects.toThrow(name);
      await expect(readdir(outside)).resolves.toStrictEqual(["secret.txt"]);
    },
  );

  it("shows control characters in the name of a link as numbers", async () => {
    await mkdir(internal());
    await symlink(outside, internal("a\u001B[2Jb"));
    await expect(start()).rejects.toThrow(String.raw`a\u{1b}[2Jb`);
  });

  it("does not open when a comment log is a link", async () => {
    await mkdir(internal("comments"), { recursive: true });
    await symlink(path.join(outside, "secret.txt"), internal("comments/Tutorial.mmd.jsonl"));
    await expect(start()).rejects.toThrow("Tutorial.mmd.jsonl");
    await expect(addTutorials(directory, "en")).rejects.toThrow("Tutorial.mmd.jsonl");
  });

  it("does not write tutorials when the internal folder has another case", async () => {
    await mkdir(path.join(directory, ".Sagyoba/comments"), { recursive: true });
    const link = path.join(directory, ".Sagyoba/comments/Tutorial.mmd.jsonl");
    await symlink(path.join(outside, "secret.txt"), link);
    // 大文字と小文字を区別する PC では、別のフォルダなので、何も足さずに終わる。
    await addTutorials(directory, "en").catch(() => {});
    await expect(readFile(path.join(outside, "secret.txt"), "utf-8")).resolves.toBe("before");
    await expect(readdir(directory)).resolves.toStrictEqual([".Sagyoba"]);
  });

  it("replaces a linked guide instead of writing through it", async () => {
    await mkdir(internal());
    await symlink(path.join(outside, "secret.txt"), internal("README.md"));
    await expect(start()).rejects.toThrow("README.md");
    await createWorkspace(directory, () => {}).prepare(DocumentTextSchema.parse("guide"));
    await expect(readFile(internal("README.md"), "utf-8")).resolves.toBe("guide");
    await expect(readFile(path.join(outside, "secret.txt"), "utf-8")).resolves.toBe("before");
  });

  it("does not add a comment through a link", async () => {
    await start();
    await symlink(path.join(outside, "secret.txt"), internal("comments/a.mmd.jsonl"));
    const { comments } = createWorkspace(directory, () => {});
    await expect(
      comments.appendByPerson({
        name: SyncedFileNameSchema.parse("a.mmd"),
        text: CommentLinesSchema.parse('{"by":"user","text":"x"}\n'),
      }),
    ).rejects.toThrow("a.mmd.jsonl");
    await expect(readFile(path.join(outside, "secret.txt"), "utf-8")).resolves.toBe("before");
  });

  it("opens a folder without links again and again", async () => {
    await start();
    await start();
    await expect(readFile(internal("README.md"), "utf-8")).resolves.toContain("'/cli.js'");
  });
});
