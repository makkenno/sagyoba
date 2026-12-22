import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { imageFolder, toImagePath } from "#shared/image-paths.ts";
import { ImageContentSchema, maxImageMegabytes } from "#shared/values.ts";
import { createInternalFolder } from "../../../adapters/internal-folder.ts";
import { readFolderBytes } from "../../../adapters/read-text.ts";
import type { ImageRepository } from "../application/ports.ts";

export const createImageRepository = (root: string): ImageRepository => ({
  add: async ({ content, name }) => {
    await createInternalFolder(root);
    await mkdir(path.join(root, imageFolder), { recursive: true });
    await writeFile(path.join(root, toImagePath(name)), Buffer.from(content, "base64"), {
      flag: "wx",
    });
  },
  read: async (name) => {
    const bytes = await readFolderBytes(path.join(root, toImagePath(name)), maxImageMegabytes);
    return ImageContentSchema.safeParse(bytes?.toString("base64")).data;
  },
});
