import { existsSync, lstatSync } from "node:fs";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { showInvisible } from "#shared/show-invisible.ts";
import { internalFolder } from "#shared/sync-protocol.ts";
import { say } from "./system-language.ts";

/** Sagyoba で開いたことがあるフォルダか。 */
export const isUsedFolder = (directory: string): boolean =>
  existsSync(path.join(directory, internalFolder));

/** ファイルがまだなければ作る。前からあるファイルやリンクには書かない。 */
export const writeNewFile = async (target: string, text: string): Promise<void> => {
  try {
    await writeFile(target, text, { flag: "wx" });
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) {
      throw error;
    }
  }
};

/**
 * 内部のフォルダを、なければ作る。
 * 図のフォルダが Git の中にあっても、コメントやごみ箱は Git に入れない。フォルダだけが先にあっても、必ず確かめる。
 */
export const createInternalFolder = async (directory: string): Promise<void> => {
  const folder = path.join(directory, internalFolder);
  await mkdir(folder, { recursive: true });
  await writeNewFile(path.join(folder, ".gitignore"), "*\n");
};

/** 内部のフォルダか、その中のどこかにあるシンボリックリンク。なければ undefined。 */
const findLink = async (folder: string): Promise<string | undefined> => {
  const status = lstatSync(folder, { throwIfNoEntry: false });
  if (status?.isSymbolicLink() === true) {
    return folder;
  }
  if (status?.isDirectory() !== true) {
    return undefined;
  }
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const link = entries.find((entry) => entry.isSymbolicLink());
  return link === undefined ? undefined : path.join(link.parentPath, link.name);
};

/** リンクの名前はフォルダを作った人が決められるので、端末の表示を書き換える文字は番号で出す。 */
const toLinkError = (link: string): Error => {
  const shown = showInvisible(link);
  return new Error(
    say({
      en: `Sagyoba stopped because ${shown} is a symbolic link, and writing there could change files outside the folder. If you did not make this link, be careful with this folder. Remove the link to open the folder.`,
      ja: `${shown} がシンボリックリンクなので、止めました。このまま開くと、フォルダの外のファイルを書き換えるおそれがあります。自分で作ったリンクでなければ、このフォルダには注意してください。開くには、リンクを消してください。`,
    }),
  );
};

/** フォルダを省略したときに開く所が、リンクなら止める。人が場所を指定したときは、リンクでも開く。 */
export const refuseLink = (folder: string): void => {
  if (lstatSync(folder, { throwIfNoEntry: false })?.isSymbolicLink() === true) {
    throw toLinkError(folder);
  }
};

/**
 * 内部のフォルダを使い始める。中に書く前に、必ず呼ぶ。
 * もらったフォルダにリンクが仕込まれていると、フォルダの外のファイルに書いてしまうので、リンクがあれば止める。
 */
export const openInternalFolder = async (directory: string): Promise<void> => {
  const link = await findLink(path.join(directory, internalFolder));
  if (link !== undefined) {
    throw toLinkError(link);
  }
};
