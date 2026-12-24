import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { FileLayout } from "#shared/folders.ts";
import { imageFolder } from "#shared/image-paths.ts";
import { stepsFolder } from "#shared/steps-path.ts";
import { internalFolder } from "#shared/sync-protocol.ts";
import { ImageNameSchema, parseJson, StepsIdSchema, WrittenAtSchema } from "#shared/values.ts";
import type { ImageName, StepsId } from "#shared/values.ts";
import { createInternalFolder } from "../../../adapters/internal-folder.ts";
import { readFolderText } from "../../../adapters/read-text.ts";
import { replaceText } from "../../../adapters/replace-text.ts";
import { InstantSchema, toWrittenAt } from "../../../shared/values.ts";
import type { TrashRepository } from "../application/ports.ts";
import { TrashNameSchema } from "../domain/stored-items.ts";
import type { StoredImage } from "../domain/stored-items.ts";
import { readFileTexts, readTrashTexts } from "./image-uses.ts";
import { listStoredFiles } from "./stored-files.ts";

/** ごみ箱に移すときに付ける時刻（file-repository.ts）。ほかの名前のものは、人が置いたかもしれないので触らない。 */
const stampPattern = /^(?<date>\d{4}-\d\d-\d\dT\d\d)-(?<minute>\d\d)-(?<second>\d\d\.\d{3}Z)-./u;

const UnusedSchema = z.record(ImageNameSchema, WrittenAtSchema);

interface TrashRepositoryOptions {
  readonly directory: string;
  readonly onError: (error: unknown) => void;
  /** 時刻が来るのを待っているコメントと、レビューの下書きの文。 */
  readonly readUnsentTexts: () => Promise<readonly string[]>;
  readonly readLayout: () => Promise<FileLayout>;
}

const toTrashFolder = (directory: string): string => path.join(directory, internalFolder, "trash");

/** 画像か、AI がしたことを使っているものを調べる関数を作る。読めないものがあれば、どれも使っていることにする。 */
const createUseFinder = async ({
  directory,
  onError,
  readUnsentTexts,
  readLayout,
}: TrashRepositoryOptions): Promise<(name: ImageName | StepsId) => StoredImage["usedBy"]> => {
  try {
    const layout = await readLayout();
    const [files, unsent, trash] = await Promise.all([
      readFileTexts(directory, layout),
      readUnsentTexts(),
      readTrashTexts(toTrashFolder(directory)),
    ]);
    const used = [...files, ...unsent].join("\n");
    const usedInTrash = trash.join("\n");
    return (name) => {
      if (used.includes(name)) {
        return "file";
      }
      return usedInTrash.includes(name) ? "trash" : "nothing";
    };
  } catch (error) {
    onError(error);
    return () => "file";
  }
};

export const createTrashRepository = (options: TrashRepositoryOptions): TrashRepository => {
  const { directory } = options;
  const trashFolder = toTrashFolder(directory);
  const images = path.join(directory, imageFolder);
  const steps = path.join(directory, stepsFolder);
  const unusedFile = path.join(directory, internalFolder, "unused-images.json");

  return {
    listImages: async () => {
      const stored = await listStoredFiles(images);
      const found = stored.flatMap(({ bytes, name }) => {
        const { data } = ImageNameSchema.safeParse(name);
        return data === undefined ? [] : [{ bytes, name: data }];
      });
      if (found.length === 0) {
        return [];
      }
      const findUse = await createUseFinder(options);
      return found.map(({ bytes, name }) => ({ bytes, name, usedBy: findUse(name) }));
    },
    listItems: async () => {
      const stored = await listStoredFiles(trashFolder);
      return stored.flatMap(({ bytes, name }) => {
        const { date, minute, second } = stampPattern.exec(name)?.groups ?? {};
        const { data: trashedAt } = InstantSchema.safeParse(
          Date.parse(`${date ?? ""}:${minute ?? ""}:${second ?? ""}`),
        );
        return trashedAt === undefined
          ? []
          : [{ bytes, name: TrashNameSchema.parse(name), trashedAt }];
      });
    },
    listSteps: async () => {
      const stored = await listStoredFiles(steps);
      const found = stored.flatMap(({ name, writtenAt }) => {
        const { data: id } = StepsIdSchema.safeParse(path.basename(name, ".json"));
        return id === undefined || !name.endsWith(".json") ? [] : [{ id, writtenAt }];
      });
      if (found.length === 0) {
        return [];
      }
      const findUse = await createUseFinder(options);
      return found.map(({ id, writtenAt }) => ({ id, usedBy: findUse(id), writtenAt }));
    },
    readUnusedSince: async () => {
      const text = await readFolderText(unusedFile);
      const { data = {} } = UnusedSchema.safeParse(parseJson(text));
      return new Map(
        Object.entries(data).map(([name, since]) => [
          ImageNameSchema.parse(name),
          InstantSchema.parse(Date.parse(since)),
        ]),
      );
    },
    removeImage: async (name) => {
      await rm(path.join(images, name), { force: true });
    },
    removeItem: async (name) => {
      await rm(path.join(trashFolder, name), { force: true });
    },
    removeSteps: async (id) => {
      await rm(path.join(steps, `${id}.json`), { force: true });
    },
    writeUnusedSince: async (unused) => {
      if (unused.size === 0) {
        await rm(unusedFile, { force: true });
        return;
      }
      const lines = Object.fromEntries(
        [...unused].map(([name, since]) => [name, toWrittenAt(since)]),
      );
      await createInternalFolder(directory);
      const draft = path.join(directory, internalFolder, `${randomUUID()}.draft`);
      await replaceText(draft, unusedFile, `${JSON.stringify(lines, undefined, 2)}\n`);
    },
  };
};
