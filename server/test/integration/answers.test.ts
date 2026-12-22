import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { AnswersSchema, answerFolder } from "#shared/sync-protocol.ts";
import { DocumentTextSchema } from "../../src/shared/values.ts";
import { SyncedFileNameSchema } from "#shared/values.ts";
import { createWorkspace } from "../../src/bootstrap/workspace.ts";

let directory = "";

const name = SyncedFileNameSchema.parse("page.html");

const start = async () => {
  const workspace = createWorkspace(directory, () => {});
  await workspace.prepare(DocumentTextSchema.parse(""));
  return workspace;
};

describe("answers", () => {
  beforeEach(async () => {
    directory = await mkdtemp(path.join(os.tmpdir(), "answers-"));
  });

  afterEach(async () => {
    await rm(directory, { force: true, recursive: true });
  });

  it("keeps the other answers when changes arrive at the same time", async () => {
    const { answers } = await start();
    await Promise.all([
      answers.merge({ answers: AnswersSchema.parse({ a: true, b: "x" }), name }),
      answers.merge({ answers: AnswersSchema.parse({ b: "y", c: ["1"] }), name }),
    ]);
    const reopened = await start();
    await expect(reopened.answers.list()).resolves.toStrictEqual([
      { answers: { a: true, b: "y", c: ["1"] }, name },
    ]);
  });

  it("starts empty when the file cannot be read", async () => {
    const { answers } = await start();
    await writeFile(path.join(directory, answerFolder, "page.html.json"), "{broken");
    await expect(answers.read(name)).resolves.toStrictEqual({ answers: {}, name });
  });

  it("moves the answers to the trash with the file", async () => {
    const { answers, files } = await start();
    await writeFile(path.join(directory, name), "<p>x</p>");
    await answers.merge({ answers: AnswersSchema.parse({ a: true }), name });
    await files.moveToTrash(name);
    await expect(answers.list()).resolves.toStrictEqual([]);
    await expect(readdir(path.join(directory, ".sagyoba/trash"))).resolves.toHaveLength(2);
  });
});
