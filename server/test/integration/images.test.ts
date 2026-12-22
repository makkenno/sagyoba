import { mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { imageFolder } from "#shared/image-paths.ts";
import { parseFileSyncClientMessage } from "#shared/sync-protocol.ts";
import { ImageContentSchema, ImageNameSchema, maxImageMegabytes } from "#shared/values.ts";
import { DocumentTextSchema } from "../../src/shared/values.ts";
import { createWorkspace } from "../../src/bootstrap/workspace.ts";

let directory = "";
let errors: unknown[] = [];

const name = ImageNameSchema.parse("a-1.png");
const content = ImageContentSchema.parse(Buffer.from("picture").toString("base64"));

const start = async () => {
  const workspace = createWorkspace(directory, (reason) => {
    errors.push(reason);
  });
  await workspace.prepare(DocumentTextSchema.parse(""));
  return workspace.images;
};

describe("images", () => {
  beforeEach(async () => {
    errors = [];
    directory = await mkdtemp(path.join(os.tmpdir(), "images-"));
  });

  afterEach(async () => {
    await rm(directory, { force: true, recursive: true });
  });

  it("saves an image as a file that an AI can open, and reads it back", async () => {
    const images = await start();
    await expect(images.save({ content, name })).resolves.toStrictEqual({ isSaved: true, name });
    await expect(readFile(path.join(directory, imageFolder, name), "utf-8")).resolves.toBe(
      "picture",
    );
    await expect(images.read(name)).resolves.toStrictEqual({ content, name });
  });

  it("never overwrites an image", async () => {
    const images = await start();
    await images.save({ content, name });
    const other = ImageContentSchema.parse("b3RoZXI=");
    await expect(images.save({ content: other, name })).resolves.toStrictEqual({
      isSaved: false,
      name,
    });
    expect(errors).toHaveLength(1);
    await expect(images.read(name)).resolves.toStrictEqual({ content, name });
  });

  it("does not read a missing file, a link, or a file that is too large", async () => {
    const images = await start();
    await expect(images.read(name)).resolves.toStrictEqual({ content: undefined, name });
    await images.save({ content, name });
    const link = ImageNameSchema.parse("link.png");
    await writeFile(path.join(directory, "secret.txt"), "secret");
    await symlink(path.join(directory, "secret.txt"), path.join(directory, imageFolder, link));
    await expect(images.read(link)).resolves.toStrictEqual({ content: undefined, name: link });
    const large = ImageNameSchema.parse("large.png");
    await writeFile(
      path.join(directory, imageFolder, large),
      Buffer.alloc(maxImageMegabytes * 1024 * 1024 + 1),
    );
    await expect(images.read(large)).resolves.toStrictEqual({ name: large });
    expect(errors).toHaveLength(1);
  });

  it.each(["../a.png", "a/b.png", ".a.png", "a.svg", "a.png/../../b.png", "a.html"])(
    "refuses the name %s",
    (bad) => {
      const save = { data: { content, name: bad }, type: "save-image" };
      const read = { data: { name: bad }, type: "read-image" };
      expect(parseFileSyncClientMessage(JSON.stringify(save))).toBeUndefined();
      expect(parseFileSyncClientMessage(JSON.stringify(read))).toBeUndefined();
    },
  );
});
