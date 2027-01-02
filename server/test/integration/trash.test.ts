import { existsSync } from "node:fs";
import {
  appendFile,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { TrashFileIdSchema } from "#shared/trash.ts";
import type { TrashedFile, TrashFileId } from "#shared/trash.ts";
import { SyncedFileNameSchema } from "#shared/values.ts";
import { DocumentTextSchema } from "../../src/shared/values.ts";
import { createWorkspace } from "../../src/bootstrap/workspace.ts";

let directory = "";
let config = "";
let errors: unknown[] = [];

const day = 24 * 60 * 60_000;
const at = (...names: readonly string[]) => path.join(directory, ".sagyoba", ...names);
const toStamp = (daysAgo: number) =>
  new Date(Date.now() - daysAgo * day).toISOString().replaceAll(":", "-");
const toLine = (line: object) => `${JSON.stringify(line)}\n`;
const toImageLine = (id: string, image: string) =>
  toLine({ by: "user", id, text: `見て ![a](.sagyoba/images/${image})` });

const openWorkspace = async () => {
  const workspace = createWorkspace(directory, (reason) => {
    errors.push(reason);
  });
  await workspace.prepare(DocumentTextSchema.parse(""));
  await mkdir(at("trash"), { recursive: true });
  await mkdir(at("images"), { recursive: true });
  return workspace;
};

const open = async () => {
  const { trash } = await openWorkspace();
  return trash;
};

const readTexts = async (...files: readonly string[]) =>
  await Promise.all(files.map(async (file) => await readFile(file, "utf-8")));

const toId = (files: readonly TrashedFile[], name: string): TrashFileId => {
  const file = files.find((other) => other.name === name);
  if (file === undefined) {
    throw new Error(`${name} is not in the trash`);
  }
  return file.id;
};

const addImages = async (...names: readonly string[]) => {
  await Promise.all(
    names.map(async (name) => {
      await writeFile(at("images", name), "12345");
    }),
  );
};

/** 時計を進めてから片付ける。 */
const sweepAfter = async (trash: Awaited<ReturnType<typeof open>>, days: number) => {
  vi.setSystemTime(Date.now() + days * day);
  await trash.sweep();
};

/** 図のフォルダと設定のフォルダを、テストごとに作る。 */
const useTemporaryFolders = () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    errors = [];
    directory = await mkdtemp(path.join(os.tmpdir(), "trash-"));
    config = await mkdtemp(path.join(os.tmpdir(), "trash-config-"));
    vi.stubEnv("SAGYOBA_CONFIG_DIR", config);
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    await rm(directory, { force: true, recursive: true });
    await rm(config, { force: true, recursive: true });
  });
};

describe("the trash", () => {
  useTemporaryFolders();

  it("removes the files and their comments after 30 days, and leaves what it did not put there", async () => {
    const trash = await open();
    const recent = `${toStamp(29)}-new.md`;
    const old = `${toStamp(31)}-old.md`;
    await Promise.all(
      [recent, old, `${old}.jsonl`, "memo.md"].map(async (name) => {
        await writeFile(at("trash", name), "");
      }),
    );
    await trash.sweep();
    await expect(readdir(at("trash"))).resolves.toStrictEqual([recent, "memo.md"]);
  });

  it("keeps everything when the person chose so, or when the setting cannot be read", async () => {
    const trash = await open();
    const old = `${toStamp(400)}-old.md`;
    await writeFile(at("trash", old), "");
    await expect(trash.change({ action: "keep", keep: "never" })).resolves.toMatchObject({
      files: { count: 1 },
      keep: "never",
    });
    await trash.sweep();
    await writeFile(path.join(config, "trash.json"), "broken");
    await trash.sweep();
    expect(existsSync(at("trash", old))).toBeTruthy();
    await trash.change({ action: "keep", keep: "90" });
    await trash.sweep();
    expect(existsSync(at("trash", old))).toBeFalsy();
  });

  it("empties the trash with the images used only there", async () => {
    const trash = await open();
    const name = `${toStamp(1)}-c.md`;
    await addImages("draft.png", "shared.png", "trashed.png");
    await writeFile(at("trash", name), "123");
    await writeFile(
      at("trash", `${name}.jsonl`),
      `${toImageLine("c-1", "trashed.png")}${toImageLine("c-2", "shared.png")}`,
    );
    await writeFile(at("comments", "a.md.jsonl"), toImageLine("c-3", "shared.png"));
    await expect(trash.change({ action: "read" })).resolves.toMatchObject({
      files: { count: 1 },
    });
    await expect(trash.change({ action: "empty" })).resolves.toMatchObject({
      files: { bytes: 0, count: 0 },
    });
    await expect(readdir(at("trash"))).resolves.toStrictEqual([]);
    // 送る前のコメントに添えた画像は、まだどこにも書かれていないので残す。
    await expect(readdir(at("images"))).resolves.toStrictEqual(["draft.png", "shared.png"]);
  });

  it("does not follow a link to another folder", async () => {
    const trash = await open();
    const outside = path.join(config, "outside");
    const old = `${toStamp(31)}-old.md`;
    await mkdir(outside);
    await writeFile(path.join(outside, old), "");
    await rm(at("trash"), { recursive: true });
    await symlink(outside, at("trash"));
    await trash.sweep();
    await trash.change({ action: "empty" });
    expect(existsSync(path.join(outside, old))).toBeTruthy();
  });
});

describe("the images of comments", () => {
  useTemporaryFolders();

  it("removes an image 30 days after nothing uses it", async () => {
    const trash = await open();
    await addImages("comment.png", "deleted.png", "note.png", "trashed.png");
    await writeFile(
      at("comments", "a.md.jsonl"),
      `${toImageLine("c-1", "comment.png")}${toImageLine("c-2", "deleted.png")}${toLine({ by: "user", delete: "c-2" })}`,
    );
    await mkdir(path.join(directory, "sub"));
    await writeFile(path.join(directory, "sub", "b.md"), "![b](.sagyoba/images/note.png)");
    await writeFile(at("trash", `${toStamp(0)}-c.md.jsonl`), toImageLine("c-3", "trashed.png"));
    await trash.change({ action: "keep", keep: "90" });
    await expect(trash.change({ action: "read" })).resolves.toMatchObject({
      unusedImages: { bytes: 5, count: 1 },
    });
    await trash.sweep();
    await sweepAfter(trash, 89);
    await expect(readdir(at("images"))).resolves.toHaveLength(4);
    await sweepAfter(trash, 1);
    // ごみ箱のコメントも同時に消えるが、その画像は、そこから数え始める。
    await expect(readdir(at("images"))).resolves.toStrictEqual([
      "comment.png",
      "note.png",
      "trashed.png",
    ]);
    await sweepAfter(trash, 90);
    await expect(readdir(at("images"))).resolves.toStrictEqual(["comment.png", "note.png"]);
  });

  it("counts again from the start when an image is used again", async () => {
    const trash = await open();
    await addImages("a.png");
    await trash.sweep();
    await appendFile(at("comments", "a.md.jsonl"), toImageLine("c-1", "a.png"));
    await sweepAfter(trash, 20);
    await appendFile(at("comments", "a.md.jsonl"), toLine({ by: "user", delete: "c-1" }));
    await sweepAfter(trash, 20);
    await sweepAfter(trash, 29);
    expect(existsSync(at("images", "a.png"))).toBeTruthy();
    await sweepAfter(trash, 1);
    expect(existsSync(at("images", "a.png"))).toBeFalsy();
  });

  it("keeps the images when a file that may use them is too large to read", async () => {
    const trash = await open();
    await addImages("a.png");
    await writeFile(path.join(directory, "large.md"), Buffer.alloc(17 * 1024 * 1024));
    await trash.sweep();
    await sweepAfter(trash, 31);
    expect(existsSync(at("images", "a.png"))).toBeTruthy();
    expect(errors).not.toHaveLength(0);
  });
});

const toAnswer = (id: string, steps: string) =>
  `${toLine({ by: "ai", id, text: "はい" })}${toLine({ by: "ai", count: 1, of: id, steps })}`;

const addSteps = async (...ids: readonly string[]) => {
  await mkdir(at("steps"), { recursive: true });
  await Promise.all(
    ids.map(async (id) => {
      await writeFile(at("steps", `${id}.json`), "[]");
    }),
  );
};

describe("the steps of answers", () => {
  useTemporaryFolders();

  it("removes only the old steps whose answer is gone", async () => {
    const trash = await open();
    await addSteps("shown", "deleted", "trashed");
    await writeFile(
      at("comments", "a.md.jsonl"),
      `${toAnswer("c-1", "shown")}${toAnswer("c-2", "deleted")}${toLine({ by: "user", delete: "c-2" })}`,
    );
    await writeFile(at("trash", `${toStamp(0)}-b.md.jsonl`), toAnswer("c-3", "trashed"));
    await sweepAfter(trash, 29);
    await expect(readdir(at("steps"))).resolves.toHaveLength(3);
    await trash.change({ action: "empty" });
    await expect(readdir(at("steps"))).resolves.toStrictEqual(["deleted.json", "shown.json"]);
    await sweepAfter(trash, 2);
    await expect(readdir(at("steps"))).resolves.toStrictEqual(["shown.json"]);
  });
});

describe("restoring from the trash", () => {
  useTemporaryFolders();

  it("lists the deleted files with their names and times, the newest first", async () => {
    const { files, trash } = await openWorkspace();
    await writeFile(path.join(directory, "a.md"), "# A");
    await writeFile(path.join(directory, "b.html"), "<p>B</p>");
    await writeFile(at("comments", "a.md.jsonl"), toLine({ by: "user", text: "はい" }));
    await writeFile(at("answers", "b.html.json"), "{}");
    await files.moveToTrash(SyncedFileNameSchema.parse("a.md"));
    vi.setSystemTime(Date.now() + day);
    await files.moveToTrash(SyncedFileNameSchema.parse("b.html"));
    await writeFile(at("trash", "memo.md"), "");
    await writeFile(at("trash", `${toStamp(0)}-memo.txt`), "");

    const listed = await trash.listFiles();
    expect(listed.map(({ name }) => name)).toStrictEqual(["b.html", "a.md"]);
    expect(listed[0]?.trashedAt).toBe(new Date().toISOString());
    await expect(trash.readText(toId(listed, "a.md"))).resolves.toBe("# A");
  });

  it("puts back a file with its comments and answers", async () => {
    const { files, trash } = await openWorkspace();
    const line = toLine({ by: "user", text: "はい" });
    await writeFile(path.join(directory, "a.html"), "<p>A</p>");
    await writeFile(at("comments", "a.html.jsonl"), line);
    await writeFile(at("answers", "a.html.json"), `{"a":true}`);
    await files.moveToTrash(SyncedFileNameSchema.parse("a.html"));

    const id = toId(await trash.listFiles(), "a.html");
    await expect(trash.restore(id)).resolves.toBe("a.html");
    await expect(
      readTexts(
        path.join(directory, "a.html"),
        at("comments", "a.html.jsonl"),
        at("answers", "a.html.json"),
      ),
    ).resolves.toStrictEqual(["<p>A</p>", line, `{"a":true}`]);
    await expect(readdir(at("trash"))).resolves.toStrictEqual([]);
    await expect(trash.restore(id)).resolves.toBeUndefined();
  });

  it("uses another name when the name is used in any folder, or has comments of its own", async () => {
    const { files, trash } = await openWorkspace();
    await writeFile(path.join(directory, "a.md"), "old");
    await writeFile(at("comments", "a.md.jsonl"), "old comment\n");
    await files.moveToTrash(SyncedFileNameSchema.parse("a.md"));
    await mkdir(path.join(directory, "sub"));
    await writeFile(path.join(directory, "sub", "A.md"), "new");
    await writeFile(at("comments", "a-2.md.jsonl"), "left comment\n");

    const id = toId(await trash.listFiles(), "a.md");
    await expect(trash.restore(id)).resolves.toBe("a-3.md");
    await expect(
      readTexts(
        path.join(directory, "sub", "A.md"),
        path.join(directory, "a-3.md"),
        at("comments", "a-3.md.jsonl"),
        at("comments", "a-2.md.jsonl"),
      ),
    ).resolves.toStrictEqual(["new", "old", "old comment\n", "left comment\n"]);
  });

  it("shortens a long name to add a number", async () => {
    const { files, trash } = await openWorkspace();
    const long = `${"a".repeat(117)}.md`;
    await writeFile(path.join(directory, long), "old");
    await files.moveToTrash(SyncedFileNameSchema.parse(long));
    await writeFile(path.join(directory, long), "new");
    const id = toId(await trash.listFiles(), long);
    await expect(trash.restore(id)).resolves.toBe(`${"a".repeat(115)}-2.md`);
  });

  it("does not read or move anything that is not a deleted file", async () => {
    const { trash } = await openWorkspace();
    await writeFile(path.join(directory, "a.md"), "# A");
    await writeFile(at("trash", "memo.md"), "memo");
    const ids = ["memo.md", "../../a.md", `${toStamp(0)}-/../../../a.md`];
    for (const text of ids) {
      const id = TrashFileIdSchema.parse(text);
      // oxlint-disable-next-line no-await-in-loop
      await expect(trash.readText(id)).resolves.toBeUndefined();
      // oxlint-disable-next-line no-await-in-loop
      await expect(trash.restore(id)).resolves.toBeUndefined();
    }
    await expect(readdir(at("trash"))).resolves.toStrictEqual(["memo.md"]);
  });
});
