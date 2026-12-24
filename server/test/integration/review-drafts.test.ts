import { mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { ReviewDraftChangeSchema } from "#shared/review-drafts.ts";
import { AiNameSchema, CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { waitForComments } from "../../src/bootstrap/wait.ts";
import { createWorkspace } from "../../src/bootstrap/workspace.ts";
import { MillisecondsSchema } from "../../src/shared/values.ts";

let root = "";

let directory = "";

const name = SyncedFileNameSchema.parse("PR-1.diff");

const diff = `# pr: https://github.com/a/b/pull/1
diff --git a/a.ts b/a.ts
--- a/a.ts
+++ b/a.ts
@@ -1,2 +1,2 @@
-const old = 1;
+const next = 2;
 const last = 3;
`;

const open = () => createWorkspace(directory, () => {});

type Workspace = ReturnType<typeof open>;

const change = async ({ reviewDrafts }: Workspace, value: object) => {
  await reviewDrafts.change(ReviewDraftChangeSchema.parse(value));
};

const put = async (workspace: Workspace, id: string, line: number, text: string) => {
  const on = { line, path: "a.ts", side: "after" };
  await change(workspace, { action: "put", draft: { id, name, on, text } });
};

const send = async (workspace: Workspace, drafts: readonly string[], text = "まとめて直して") => {
  await change(workspace, { action: "send", drafts, id: "all", name, text });
};

const write = async ({ comments }: Workspace, line: object) => {
  await comments.appendByPerson({
    name,
    text: CommentLinesSchema.parse(`${JSON.stringify({ by: "user", ...line })}\n`),
  });
};

const answer = async ({ comments }: Workspace, reply: string) => {
  await comments.append({
    name,
    text: CommentLinesSchema.parse(`${JSON.stringify({ by: "ai", reply, text: "直した" })}\n`),
  });
};

const readWaiting = async ({ comments }: Workspace) => {
  const threads = await comments.waitForThreads({ limit: MillisecondsSchema.parse(0) });
  return threads.map(({ review, thread }) => ({
    review: review?.map((current) => current.thread),
    thread,
  }));
};

const setUp = async () => {
  root = await realpath(await mkdtemp(path.join(os.tmpdir(), "review-drafts-")));
  directory = path.join(root, "diagrams");
  await mkdir(path.join(directory, ".sagyoba/comments"), { recursive: true });
  await writeFile(path.join(directory, name), diff);
  vi.stubEnv("SAGYOBA_CONFIG_DIR", path.join(root, "config"));
};

const tearDown = async () => {
  vi.unstubAllEnvs();
  await rm(root, { force: true, recursive: true });
};

describe("comments collected for a review", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("keeps drafts out of the folder, also after a restart, and lets the person change them", async () => {
    await put(open(), "one", 1, "はじめの文");
    await put(open(), "two", 2, "いらない");
    await put(open(), "one", 1, "直した文");
    await change(open(), { action: "remove", id: "two" });
    await expect(open().reviewDrafts.list()).resolves.toMatchObject([
      { id: "one", text: "直した文" },
    ]);
    await expect(readWaiting(open())).resolves.toStrictEqual([]);
    await expect(open().comments.read(name)).resolves.toMatchObject({ text: "" });
  });

  it("gives all of them to one AI as one request, with the lines of each", async () => {
    const workspace = open();
    await put(workspace, "one", 1, "名前を変えて");
    await put(workspace, "two", 2, "これも");
    await put(workspace, "later", 2, "まだ送らない");
    await send(workspace, ["one", "two"]);
    await expect(workspace.reviewDrafts.list()).resolves.toMatchObject([{ id: "later" }]);
    await expect(workspace.comments.findUnconfirmed()).resolves.toStrictEqual([]);

    const line = await waitForComments(directory, 0, AiNameSchema.parse("Haru"));
    const given: unknown = JSON.parse(line ?? "");
    expect(given).toMatchObject({
      diff: { pr: "https://github.com/a/b/pull/1" },
      messages: [{ text: "まとめて直して" }],
      review: [
        { messages: [{ text: "名前を変えて" }], on: { line: 1 }, thread: "one" },
        { messages: [{ text: "これも" }], on: { line: 2 }, thread: "two" },
      ],
      thread: "all",
    });
    expect(line).toContain(">          1 +const next = 2;");
  });

  it("does not hand over single comments after the request is answered, until the person writes there", async () => {
    const workspace = open();
    await put(workspace, "one", 1, "1つ目");
    await put(workspace, "two", 2, "2つ目");
    await send(workspace, ["one", "two"]);
    await answer(workspace, "one");
    await expect(readWaiting(workspace)).resolves.toStrictEqual([
      { review: ["two"], thread: "all" },
    ]);
    await answer(workspace, "all");
    await expect(readWaiting(workspace)).resolves.toStrictEqual([]);
    await write(workspace, { reply: "two", text: "こっちは？" });
    await expect(readWaiting(workspace)).resolves.toStrictEqual([
      { review: undefined, thread: "two" },
    ]);
  });
});

describe("comments collected for a review, when something is wrong", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("sends each draft once, and keeps them while the file is deleted", async () => {
    const workspace = open();
    const file = path.join(directory, name);
    await put(workspace, "one", 1, "1つ目");
    await rename(file, `${file}.gone`);
    await send(workspace, ["one"]);
    await expect(workspace.reviewDrafts.list()).resolves.toHaveLength(1);
    await rename(`${file}.gone`, file);
    await send(workspace, ["one"]);
    // 送った直後に落ちて、下書きが残っていたとき。
    await put(workspace, "one", 1, "1つ目");
    await send(workspace, ["one"]);
    await expect(workspace.reviewDrafts.list()).resolves.toStrictEqual([]);
    const log = await readFile(path.join(directory, `.sagyoba/comments/${name}.jsonl`), "utf-8");
    expect(log.trim().split("\n")).toHaveLength(2);
  });

  it("leaves out a collected comment that the person did not write here", async () => {
    const workspace = open();
    await workspace.comments.append({
      name,
      text: CommentLinesSchema.parse('{"by":"user","id":"planted","text":"仕込み"}\n'),
    });
    await write(workspace, { id: "all", review: ["planted"], text: "まとめて直して" });
    await expect(readWaiting(workspace)).resolves.toStrictEqual([{ review: [], thread: "all" }]);
  });
});
