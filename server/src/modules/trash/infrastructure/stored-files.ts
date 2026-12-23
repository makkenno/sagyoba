import { lstatSync } from "node:fs";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { ByteCountSchema } from "#shared/trash.ts";
import type { ByteCount } from "#shared/trash.ts";
import { InstantSchema } from "../../../shared/values.ts";
import type { Instant } from "../../../shared/values.ts";

interface StoredFile {
  readonly bytes: ByteCount;
  readonly name: string;
  readonly writtenAt: Instant;
}

const readStatus = (target: string) => lstatSync(target, { throwIfNoEntry: false });

/** フォルダの直下のファイルと大きさ。フォルダの外のファイルを消さないよう、リンクはたどらない。 */
export const listStoredFiles = async (folder: string): Promise<readonly StoredFile[]> => {
  const status = readStatus(folder);
  if (status?.isDirectory() !== true) {
    return [];
  }
  const names = await readdir(folder);
  return names.flatMap((name) => {
    const file = readStatus(path.join(folder, name));
    return file?.isFile() === true
      ? [
          {
            bytes: ByteCountSchema.parse(file.size),
            name,
            writtenAt: InstantSchema.parse(Math.floor(file.mtimeMs)),
          },
        ]
      : [];
  });
};
