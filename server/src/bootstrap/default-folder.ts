import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { internalFolder } from "#shared/sync-protocol.ts";
import { isUsedFolder, refuseLink } from "../adapters/internal-folder.ts";

/** フォルダを省略したときに、図とノートを置く所。 */
export const defaultFolder = ".sagyoba";

/**
 * フォルダを省略したときに開く所。
 * 図のフォルダの中には、内部のファイルを置く同じ名前のフォルダができる。
 * もらったプロジェクトに仕込まれたリンクをたどって、外のフォルダを開かないよう、リンクなら止める。
 * プロジェクトのフォルダをそのまま開いていれば、そこにあるのは内部のファイルなので、図のフォルダとして開かない。
 */
export const findDefaultFolder = (project: string): string => {
  const directory = path.join(project, defaultFolder);
  refuseLink(directory);
  if (isUsedFolder(directory)) {
    return directory;
  }
  return existsSync(path.join(project, internalFolder, "comments")) ? project : directory;
};

/** はじめて作るときだけ、中のものを Git に入れないようにする。使う人のファイルは変えない。 */
export const prepareFolder = async (directory: string): Promise<void> => {
  if (path.basename(directory) !== defaultFolder || existsSync(directory)) {
    return;
  }
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, ".gitignore"), "*\n");
};
