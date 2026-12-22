import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { parseCommentLog } from "#shared/comment-log.ts";
import { DelayedCommentChangeSchema } from "#shared/delayed-comments.ts";
import { CommentIdSchema, CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { createWorkspace } from "../../src/bootstrap/workspace.ts";

let root = "";

let directory = "";

const name = SyncedFileNameSchema.parse("plan.md");
const hour = 60 * 60_000;

const stops: (() => void)[] = [];

const open = () => createWorkspace(directory, () => {});

type Workspace = ReturnType<typeof open>;

const start = (workspace: Workspace) => {
  stops.push(workspace.delayedComments.start());
};

const add = async ({ delayedComments }: Workspace, delay: number, changes: object = {}) => {
  await delayedComments.change(
    DelayedCommentChangeSchema.parse({
      action: "add",
      comment: {
        id: "later",
        name,
        place: { kind: "reply", thread: "a" },
        sendAt: new Date(Date.now() + delay).toISOString(),
        text: "進んだか見て",
        ...changes,
      },
    }),
  );
};

const append = async ({ comments }: Workspace, line: object) => {
  await comments.appendByPerson({
    name,
    text: CommentLinesSchema.parse(`${JSON.stringify({ by: "user", ...line })}\n`),
  });
};

const readThreads = async ({ comments }: Workspace) => {
  const { text } = await comments.read(name);
  return parseCommentLog(text).threads;
};

const eventually = async (check: () => Promise<void>) => {
  await vi.waitFor(check, { interval: 20, timeout: 4000 });
};

const setUp = async () => {
  root = await realpath(await mkdtemp(path.join(os.tmpdir(), "delayed-comments-")));
  directory = path.join(root, "diagrams");
  await mkdir(path.join(directory, ".sagyoba/comments"), { recursive: true });
  await writeFile(path.join(directory, name), "# 計画\n");
  vi.stubEnv("SAGYOBA_CONFIG_DIR", path.join(root, "config"));
  await append(open(), { id: "a", text: "はじめ" });
};

const tearDown = async () => {
  for (const stop of stops.splice(0)) {
    stop();
  }
  vi.unstubAllEnvs();
  await rm(root, { force: true, recursive: true });
};

describe("comments to send later", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("keeps a comment away from AI until its time, then hands it over as the person's", async () => {
    const workspace = open();
    await append(workspace, { emoji: "👍", react: "a" });
    await workspace.comments.append({
      name,
      text: CommentLinesSchema.parse('{"by":"ai","reply":"a","text":"始めます"}\n'),
    });
    await add(workspace, hour);
    await add(workspace, -hour, { id: "due", text: "もう見て" });
    start(workspace);
    await eventually(async () => {
      await expect(workspace.delayedComments.list()).resolves.toMatchObject([{ id: "later" }]);
    });
    const [waiting] = await workspace.comments.waitForThreads({});
    expect(waiting?.messages.at(-1)).toMatchObject({ by: "user", id: "due", text: "もう見て" });
    await expect(workspace.comments.findUnconfirmed()).resolves.toStrictEqual([]);
    await expect(
      readFile(path.join(directory, ".sagyoba/comments/plan.md.jsonl"), "utf-8"),
    ).resolves.not.toContain("進んだか見て");
  });

  it("starts a new conversation on the chosen place, once, even when the folder is open twice", async () => {
    const [one, other] = [open(), open()];
    await add(one, -1, { place: { kind: "start", on: { quote: "計画" } } });
    start(one);
    start(other);
    await eventually(async () => {
      await expect(readThreads(one)).resolves.toHaveLength(2);
    });
    await expect(one.delayedComments.list()).resolves.toStrictEqual([]);
    const threads = await readThreads(other);
    expect(threads.at(-1)).toMatchObject({ id: "later", on: { quote: "計画" } });
    expect(threads.at(-1)?.messages).toHaveLength(1);
  });

  it("sends now or cancels when the person asks", async () => {
    const workspace = open();
    await add(workspace, hour);
    await add(workspace, hour, { id: "never" });
    await workspace.delayedComments.change({
      action: "cancel",
      id: CommentIdSchema.parse("never"),
    });
    await workspace.delayedComments.change({ action: "send", id: CommentIdSchema.parse("later") });
    await expect(workspace.delayedComments.list()).resolves.toStrictEqual([]);
    const [thread] = await readThreads(workspace);
    expect(thread?.messages.map(({ id }) => id)).toStrictEqual(["a", "later"]);
  });
});

describe("comments to send later, when things changed meanwhile", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("opens a resolved conversation again, so that AI gets the comment", async () => {
    const workspace = open();
    await append(workspace, { resolve: "a" });
    await add(workspace, -1);
    start(workspace);
    await eventually(async () => {
      await expect(readThreads(workspace)).resolves.toMatchObject([
        { isResolved: false, messages: [{ id: "a" }, { id: "later" }] },
      ]);
    });
  });

  it("waits while the file or the conversation is deleted, and sends after it is restored", async () => {
    const workspace = open();
    const file = path.join(directory, name);
    await add(workspace, -1);
    const send = { action: "send", id: CommentIdSchema.parse("later") } as const;
    await rename(file, `${file}.gone`);
    await workspace.delayedComments.change(send);
    await rename(`${file}.gone`, file);
    await append(workspace, { delete: "a" });
    await workspace.delayedComments.change(send);
    await expect(workspace.delayedComments.list()).resolves.toHaveLength(1);
    await append(workspace, { restore: "a" });
    await workspace.delayedComments.change(send);
    await expect(workspace.delayedComments.list()).resolves.toStrictEqual([]);
  });

  it("sends once after it was interrupted while sending", async () => {
    const workspace = open();
    await add(workspace, -1);
    const parent = path.join(root, "config/delayed-comments");
    const [folder] = await readdir(parent);
    const file = path.join(parent, folder ?? "", "later");
    await rename(`${file}.json`, `${file}.sending`);
    // 送った直後に落ちて、印だけが残っていたとき。
    await append(workspace, { id: "later", reply: "a", text: "進んだか見て" });
    start(workspace);
    await eventually(async () => {
      await expect(readdir(path.dirname(file))).resolves.toStrictEqual([]);
    });
    const [thread] = await readThreads(workspace);
    expect(thread?.messages).toHaveLength(2);
  });
});
