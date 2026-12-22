import { createHash } from "node:crypto";
import { mkdir, realpath, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { toConfigPath } from "./config-path.ts";

// 図のフォルダごとに分けて、使う人の設定のフォルダに置くファイル。

/** 図のフォルダ（directory）のものを置く場所。group は種類ごとのフォルダの名前。 */
export const toFolderConfigPath = async (
  directory: string,
  group: string,
  suffix: string,
): Promise<string> => {
  const key = createHash("sha256")
    .update(await realpath(directory))
    .digest("hex")
    .slice(0, 16);
  return toConfigPath(path.join(group, `${key}${suffix}`));
};

/** ほかのユーザーに読ませない。書きかけを読まれないよう、書き終えてから置き換える。 */
export const writePrivateText = async (file: string, text: string): Promise<void> => {
  await mkdir(path.dirname(file), { mode: 0o700, recursive: true });
  const temporary = `${file}.${String(process.pid)}.tmp`;
  await writeFile(temporary, text, { mode: 0o600 });
  await rename(temporary, file);
};

export const writePrivateJson = async (file: string, value: unknown): Promise<void> => {
  await writePrivateText(file, `${JSON.stringify(value, undefined, 2)}\n`);
};

export const hasErrorCode = (error: unknown, code: string): boolean =>
  error instanceof Error && "code" in error && error.code === code;
