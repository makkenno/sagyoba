import { rm } from "node:fs/promises";
import path from "node:path";
import type { FileLayout } from "#shared/folders.ts";
import { FileTextSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { readFolderText } from "../../../adapters/read-text.ts";
import { InstantSchema } from "../../../shared/values.ts";
import type { TrashRepository } from "../application/ports.ts";
import { TrashNameSchema } from "../domain/stored-items.ts";
import { findFreeName, restoreItem } from "./restore-item.ts";
import { listStoredFiles } from "./stored-files.ts";

/** ごみ箱に移すときに付ける時刻（file-repository.ts）。ほかの名前のものは、人が置いたかもしれないので触らない。 */
const stampPattern =
  /^(?<date>\d{4}-\d\d-\d\dT\d\d)-(?<minute>\d\d)-(?<second>\d\d\.\d{3}Z)-(?<file>.+)$/su;

interface TrashedItemsOptions {
  readonly directory: string;
  readonly readLayout: () => Promise<FileLayout>;
  readonly trashFolder: string;
}

/** 消したファイルと、付いていたもの。 */
export const createTrashedItems = ({
  directory,
  readLayout,
  trashFolder,
}: TrashedItemsOptions): Pick<
  TrashRepository,
  "listItems" | "readItemText" | "removeItem" | "restoreItem"
> => ({
  listItems: async () => {
    const stored = await listStoredFiles(trashFolder);
    return stored.flatMap(({ bytes, name }) => {
      const { date, file, minute, second } = stampPattern.exec(name)?.groups ?? {};
      const { data: trashedAt } = InstantSchema.safeParse(
        Date.parse(`${date ?? ""}:${minute ?? ""}:${second ?? ""}`),
      );
      return trashedAt === undefined
        ? []
        : [
            {
              bytes,
              fileName: SyncedFileNameSchema.safeParse(file).data,
              name: TrashNameSchema.parse(name),
              trashedAt,
            },
          ];
    });
  },
  readItemText: async (name) =>
    FileTextSchema.safeParse(await readFolderText(path.join(trashFolder, name))).data,
  removeItem: async (name) => {
    await rm(path.join(trashFolder, name), { force: true });
  },
  restoreItem: async (name, fileName) => {
    const free = findFreeName(directory, await readLayout(), fileName);
    await restoreItem(directory, path.join(trashFolder, name), free);
    return free;
  },
});
