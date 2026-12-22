import { mkdir, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  AiInstructionsSchema,
  AiNameSchema,
  CommentLinesSchema,
  SyncedFileNameSchema,
} from "#shared/values.ts";
import { waitForComments } from "../../src/bootstrap/wait.ts";
import { createFolderComments } from "../../src/bootstrap/workspace.ts";
import { createInstructionsStore } from "../../src/modules/ai-calls/infrastructure/ai-instructions.ts";

let directory = "";

const write = async (line: string) => {
  await createFolderComments(directory).appendByPerson({
    name: SyncedFileNameSchema.parse("a.mmd"),
    text: CommentLinesSchema.parse(`${line}\n`),
  });
};

const setUp = async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), "wait-for-comments-"));
  await mkdir(path.join(directory, ".sagyoba/comments"), { recursive: true });
  vi.stubEnv("SAGYOBA_CONFIG_DIR", path.join(directory, "config"));
};

const tearDown = async () => {
  vi.unstubAllEnvs();
  await rm(directory, { force: true, recursive: true });
};

describe("waiting for comments", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("returns only the conversations whose last message is by the person", async () => {
    await write('{"by":"ai","id":"q","on":"api","text":"これでいいですか？"}');
    await expect(waitForComments(directory, 0)).resolves.toBeUndefined();

    const waiting = waitForComments(directory, 10);
    await write('{"by":"user","reply":"q","text":"直して"}');
    await expect(waiting).resolves.toBe(
      `{"file":"a.mmd","replyIn":".sagyoba/comments/a.mmd.jsonl","thread":"q","on":"api","messages":[${[
        '{"id":"q","by":"ai","text":"これでいいですか？"}',
        '{"id":"line-2","by":"user","text":"直して"}',
      ].join(",")}]}`,
    );

    await write('{"by":"ai","reply":"q","text":"直しました"}');
    await expect(waitForComments(directory, 0)).resolves.toBeUndefined();
  });

  it("gives the instructions of this folder before the conversations", async () => {
    const other = path.join(directory, "other");
    await mkdir(other);
    await createInstructionsStore(other).write(AiInstructionsSchema.parse("ほかのフォルダ"));
    await createInstructionsStore(directory).write(AiInstructionsSchema.parse("短く\n書く"));
    await expect(waitForComments(directory, 0)).resolves.toBeUndefined();
    await write('{"by":"user","id":"a","text":"直して"}');
    const text = await waitForComments(directory, 0);
    expect(text?.split("\n")).toStrictEqual([
      String.raw`{"instructions":"短く\n書く"}`,
      expect.stringContaining('"thread":"a"'),
    ]);
  });

  it("counts a reaction by AI as an answer, but not a read mark", async () => {
    await write('{"by":"user","id":"a","text":"ありがとう"}');
    await write('{"by":"ai","read":"a"}');
    await expect(waitForComments(directory, 0)).resolves.toContain('"thread":"a"');
    await write('{"by":"ai","react":"a","emoji":"👍"}');
    await expect(waitForComments(directory, 0)).resolves.toBeUndefined();
  });

  it("leaves a conversation to the AI that took it first, until its time runs out", async () => {
    const take = async (minutesAgo: number, name: string) => {
      await write(
        JSON.stringify({
          at: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
          by: "ai",
          name,
          read: "a",
        }),
      );
    };
    await write('{"by":"user","id":"a","text":"直して"}');
    await take(11, "Aoi");
    await expect(waitForComments(directory, 0, "Sora")).resolves.toContain('"thread":"a"');
    await take(1, "Aoi");
    await write('{"by":"user","reply":"a","text":"ここも"}');
    await expect(waitForComments(directory, 0, "Sora")).resolves.toBeUndefined();
    await expect(waitForComments(directory, 0, "Aoi")).resolves.toContain('"thread":"a"');
    await expect(waitForComments(directory, 0)).resolves.toContain('"thread":"a"');
  });
});

describe("waiting beside other AI", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("leaves a conversation to the AI that is called by name, while it is there", async () => {
    await write('{"by":"user","id":"a","text":"@Aoi 直して"}');
    await write('{"by":"user","reply":"a","text":"急ぎです"}');
    await expect(waitForComments(directory, 0, "Sora")).resolves.toContain('"thread":"a"');

    const aoi = await createFolderComments(directory).announce(AiNameSchema.parse("Aoi"));
    await expect(waitForComments(directory, 0, "Sora")).resolves.toBeUndefined();
    await expect(waitForComments(directory, 0)).resolves.toBeUndefined();
    await expect(waitForComments(directory, 0, "Aoi")).resolves.toContain('"thread":"a"');
    aoi.leave();
    await expect(waitForComments(directory, 0, "Sora")).resolves.toContain('"thread":"a"');
  });

  it("leaves a reply to the AI that spoke last, unless it stays busy or another AI is called", async () => {
    const reply = async (id: string, secondsAgo: number, text: string) => {
      await write(
        JSON.stringify({
          at: new Date(Date.now() - secondsAgo * 1000).toISOString(),
          by: "user",
          reply: id,
          text,
        }),
      );
    };
    await write('{"by":"ai","id":"a","name":"Aoi","text":"どうしますか？"}');
    await reply("a", 60, "お願いします");
    const aoi = await createFolderComments(directory).announce(AiNameSchema.parse("Aoi"));
    await expect(waitForComments(directory, 0, "Sora")).resolves.toBeUndefined();
    await expect(waitForComments(directory, 0, "Aoi")).resolves.toContain('"thread":"a"');

    await aoi.startWorking();
    await expect(waitForComments(directory, 0, "Sora")).resolves.toContain('"thread":"a"');
    await reply("a", 0, "まだですか？");
    await expect(waitForComments(directory, 0, "Sora")).resolves.toBeUndefined();
    await reply("a", 0, "@Sora お願いします");
    await expect(waitForComments(directory, 0, "Sora")).resolves.toContain('"thread":"a"');
    aoi.leave();
  });

  it("does not wait on resolved or deleted conversations", async () => {
    await write('{"by":"user","id":"a","text":"1"}');
    await write('{"by":"user","id":"b","text":"2"}');
    await write('{"by":"user","resolve":"a"}');
    await write('{"by":"user","delete":"b"}');
    await expect(waitForComments(directory, 0)).resolves.toBeUndefined();
  });
});
