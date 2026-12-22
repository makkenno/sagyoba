import { realpath, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { FolderPathSchema } from "#shared/values.ts";
import type { FolderPath, TypedFolder } from "#shared/values.ts";
import type { AiFolders } from "../application/ports.ts";
import { readLines, updateLines } from "./config-lines.ts";

/** AI を確認なしで動かしてよいフォルダの一覧と、図のフォルダごとに選んだ、AI を動かすフォルダ。 */
const allowedName = "ai-call-folders.txt";

const chosenName = "ai-run-folders.txt";

/** 入力された場所を、実際のフォルダにする。「~」はホームにする。フォルダでなければ undefined。 */
const findFolder = async (input: TypedFolder): Promise<FolderPath | undefined> => {
  const expanded = input.trim().replace(/^~(?=\/|$)/u, () => os.homedir());
  if (!path.isAbsolute(expanded) || /[\n\r\t]/u.test(expanded)) {
    return undefined;
  }
  try {
    const folder = await realpath(expanded);
    const status = await stat(folder);
    return status.isDirectory() && !/[\n\r\t]/u.test(folder)
      ? FolderPathSchema.parse(folder)
      : undefined;
  } catch {
    return undefined;
  }
};

/** 図のフォルダ（directory）で使う設定。 */
export const createAiFolders = (directory: string): AiFolders => ({
  // このフォルダで、AI を確認なしで動かせるようにする。使う人が画面で確かめたときだけ呼ぶ。
  allow: async (folder) => {
    await updateLines(allowedName, (lines) => [...new Set([...lines, folder])]);
  },
  // 1行は「図のフォルダ、タブ、動かすフォルダ」。
  choose: async (folder) => {
    await updateLines(chosenName, (lines) => [
      ...lines.filter((line) => !line.startsWith(`${directory}\t`)),
      `${directory}\t${folder}`,
    ]);
  },
  findFolder,
  readAllowed: async () => {
    const lines = await readLines(allowedName);
    return lines.flatMap((line) => FolderPathSchema.safeParse(line).data ?? []);
  },
  readChosen: async () => {
    const lines = await readLines(chosenName);
    const chosen = lines.find((line) => line.startsWith(`${directory}\t`));
    return FolderPathSchema.parse(
      chosen?.slice(directory.length + 1) ?? (await realpath(process.cwd())),
    );
  },
  revoke: async (folder) => {
    await updateLines(allowedName, (lines) => lines.filter((line) => line !== folder));
  },
});
