import { lstatSync } from "node:fs";
import { mkdir, rename, rm, rmdir } from "node:fs/promises";
import path from "node:path";
import { isInFolder, SubfolderSchema, toComparableName, toParentFolder } from "#shared/folders.ts";
import type { FileLayout, FolderChange, Subfolder } from "#shared/folders.ts";
import { showInvisible } from "#shared/show-invisible.ts";
import type { SyncedFileName } from "#shared/values.ts";
import { say } from "../../../adapters/system-language.ts";
import { FilePathSchema } from "../../../shared/values.ts";
import type { FilePath } from "../../../shared/values.ts";
import { createLayoutReader, finderFile } from "./read-layout.ts";

const folderFailure = (en: string, ja: string): Error => new Error(say({ en, ja }));

/** まだないことを確かめる。大文字と小文字だけを変えるときは、同じものが見つかってもよい。 */
const refuseExisting = (target: string, from?: string): void => {
  const isSame = from !== undefined && toComparableName(from) === toComparableName(target);
  if (!isSame && lstatSync(target, { throwIfNoEntry: false }) !== undefined) {
    throw folderFailure(
      "Something with the same name is already there.",
      "同じ名前のものが、もうそこにあります。",
    );
  }
};

type ToPath = (folder: Subfolder | undefined, name?: string) => string;

const requireFolder = ({ folders }: FileLayout, folder: Subfolder | undefined): void => {
  if (folder !== undefined && !folders.some((other) => other.path === folder)) {
    throw folderFailure(
      `The folder ${showInvisible(folder)} was not found.`,
      `フォルダ「${showInvisible(folder)}」が見つかりません。`,
    );
  }
};

const moveFolder = async (toPath: ToPath, layout: FileLayout, from: Subfolder, to: Subfolder) => {
  requireFolder(layout, from);
  requireFolder(layout, toParentFolder(to));
  const depths = layout.folders.flatMap((folder) =>
    isInFolder(folder.path, from)
      ? [SubfolderSchema.safeParse(`${to}${folder.path.slice(from.length)}`).success]
      : [],
  );
  if ((from !== to && isInFolder(to, from)) || depths.includes(false)) {
    throw folderFailure(
      "The folder cannot be moved there.",
      "そこには、このフォルダを移動できません。",
    );
  }
  refuseExisting(toPath(to), toPath(from));
  await rename(toPath(from), toPath(to));
};

const moveFile = async (
  toPath: ToPath,
  { places }: FileLayout,
  name: SyncedFileName,
  folder: Subfolder | undefined,
) => {
  const place = places.find((other) => other.name === name);
  if (place === undefined) {
    throw folderFailure("The file was not found.", "ファイルが見つかりません。");
  }
  if (place.folder === folder) {
    return;
  }
  refuseExisting(toPath(folder, name));
  await rename(toPath(place.folder, name), toPath(folder, name));
};

/** 図のフォルダの中のフォルダと、ファイルの置き場所を変える。 */
export const createFolderTree = (directory: string) => {
  const readLayout = createLayoutReader(directory);
  const toPath: ToPath = (folder, name = "") => path.join(directory, folder ?? "", name);

  /** 今あるファイルの場所。なければ、folder に作るときの場所。 */
  const toTarget = async (name: SyncedFileName, folder?: Subfolder): Promise<FilePath> => {
    const { folders, places } = await readLayout();
    const place =
      places.find((other) => other.name === name) ??
      places.find((other) => toComparableName(other.name) === toComparableName(name));
    if (place !== undefined) {
      return FilePathSchema.parse(toPath(place.folder, place.name));
    }
    // 見つけたフォルダにだけ書くので、リンクをたどってフォルダの外に書くことはない。
    const isPresent = folders.some((other) => other.path === folder);
    return FilePathSchema.parse(toPath(isPresent ? folder : undefined, name));
  };

  const change = async (request: FolderChange): Promise<void> => {
    const layout = await readLayout();
    switch (request.action) {
      case "create": {
        requireFolder(layout, toParentFolder(request.folder));
        refuseExisting(toPath(request.folder));
        await mkdir(toPath(request.folder));
        break;
      }
      case "move-file": {
        requireFolder(layout, request.folder);
        await moveFile(toPath, layout, request.name, request.folder);
        break;
      }
      case "move-folder": {
        await moveFolder(toPath, layout, request.from, request.to);
        break;
      }
      case "remove": {
        requireFolder(layout, request.folder);
        const target = toPath(request.folder);
        if (layout.folders.some((other) => other.path === request.folder && other.isEmpty)) {
          await rm(path.join(target, finderFile), { force: true });
        }
        // 何か入っていれば、rmdir が失敗する。
        await rmdir(target);
        break;
      }
      // no default
    }
  };

  return { change, readLayout, toTarget };
};
