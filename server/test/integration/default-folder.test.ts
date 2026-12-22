import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { findDefaultFolder, prepareFolder } from "../../src/bootstrap/default-folder.ts";

let project = "";

const make = async (folder: string) => {
  await mkdir(path.join(project, folder), { recursive: true });
};

const find = () => path.relative(project, findDefaultFolder(project));

describe("the folder that opens when none is given", () => {
  beforeEach(async () => {
    project = await mkdtemp(path.join(os.tmpdir(), "default-folder-"));
  });

  afterEach(async () => {
    await rm(project, { force: true, recursive: true });
  });

  it("is a new hidden folder, also next to a folder of other files", async () => {
    expect(find()).toBe(".sagyoba");
    await make("diagrams");
    await writeFile(path.join(project, "diagrams/order.mmd"), "");
    expect(find()).toBe(".sagyoba");
  });

  it("stays the hidden folder once it is used", async () => {
    await make(".sagyoba/.sagyoba/comments");
    await make("diagrams/.sagyoba");
    expect(find()).toBe(".sagyoba");
  });

  it("does not take the internal files of the project folder for notes", async () => {
    await make(".sagyoba/comments");
    expect(find()).toBe("");
  });

  it("is never a link that came with the project", async () => {
    await make("elsewhere");
    await symlink(path.join(project, "elsewhere"), path.join(project, ".sagyoba"));
    expect(find).toThrow(".sagyoba");
  });

  it("keeps only a new hidden folder out of Git", async () => {
    const hidden = path.join(project, ".sagyoba");
    await prepareFolder(hidden);
    await expect(readFile(path.join(hidden, ".gitignore"), "utf-8")).resolves.toBe("*\n");
    await rm(path.join(hidden, ".gitignore"));
    await prepareFolder(hidden);
    await prepareFolder(path.join(project, "diagrams"));
    await expect(readdir(hidden)).resolves.toStrictEqual([]);
    await expect(readdir(project)).resolves.toStrictEqual([".sagyoba"]);
  });
});
