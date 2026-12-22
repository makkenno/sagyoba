import { mkdir, readdir, utimes, writeFile } from "node:fs/promises";
import path from "node:path";
import { internalFolder, toCommentPath } from "#shared/sync-protocol.ts";
import { createInternalFolder, writeNewFile } from "../../../adapters/internal-folder.ts";
import { readText } from "../../../adapters/read-text.ts";
import type { FirstRun } from "../application/ports.ts";

export const createFirstRun = (directory: string): FirstRun => {
  const asked = path.join(directory, internalFolder, "connect-asked");
  return {
    addTutorials: async (tutorials) => {
      await createInternalFolder(directory);
      // 一覧は更新の新しい順なので、番号の順に並ぶよう、先のものほど新しくする。
      const start = Date.now();
      const toTime = (index: number) => new Date(start + (tutorials.length - index) * 10);
      await Promise.all(
        tutorials.map(async ({ comments, name, text }, index) => {
          const log = path.join(directory, toCommentPath(name));
          await mkdir(path.dirname(log), { recursive: true });
          await writeNewFile(log, comments);
          const file = path.join(directory, name);
          await writeNewFile(file, text);
          await utimes(file, toTime(index), toTime(index));
        }),
      );
    },
    isNewFolder: async () => {
      await mkdir(directory, { recursive: true });
      const names = await readdir(directory);
      // 大文字と小文字を区別しない PC では、.Sagyoba も内部のフォルダになる。
      return names.every((name) => name.startsWith(".") && name.toLowerCase() !== internalFolder);
    },
    rememberAsked: async () => {
      await createInternalFolder(directory);
      await writeFile(asked, "");
    },
    wasAsked: async () => (await readText(asked)) !== undefined,
  };
};
