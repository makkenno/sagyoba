import { chmod, lstat, rename, writeFile } from "node:fs/promises";
import { hasErrorCode } from "./folder-config.ts";

/** 今のファイルの、読み書きできる人の決まり。なければ undefined。 */
const readMode = async (target: string): Promise<number | undefined> => {
  try {
    const status = await lstat(target);
    return status.isFile() ? status.mode % 0o1000 : undefined;
  } catch (error) {
    if (hasErrorCode(error, "ENOENT")) {
      return undefined;
    }
    throw error;
  }
};

/**
 * 書きかけを読まれないよう、draft に書き終えてから target に置き換える。
 * 自分だけが読めるようにしたファイルを、ほかのユーザーが読めるファイルに変えない。
 */
export const replaceText = async (draft: string, target: string, text: string): Promise<void> => {
  const mode = await readMode(target);
  if (mode === undefined) {
    await writeFile(draft, text);
  } else {
    await writeFile(draft, text, { mode: 0o600 });
    await chmod(draft, mode);
  }
  await rename(draft, target);
};
