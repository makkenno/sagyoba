import { readdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { DelayedCommentSchema } from "#shared/delayed-comments.ts";
import type { DelayedComment } from "#shared/delayed-comments.ts";
import { parseJson } from "#shared/values.ts";
import type { CommentId } from "#shared/values.ts";
import {
  hasErrorCode,
  toFolderConfigPath,
  writePrivateJson,
} from "../../../adapters/folder-config.ts";
import { readText } from "../../../adapters/read-text.ts";
import type { DelayedCommentRepository } from "../application/ports.ts";

const waitingSuffix = ".json";

/** 送っている途中のもの。 */
const takenSuffix = ".sending";

/** 名前を変える。もうなければ false。 */
const tryRename = async (from: string, to: string): Promise<boolean> => {
  try {
    await rename(from, to);
    return true;
  } catch (error) {
    if (hasErrorCode(error, "ENOENT")) {
      return false;
    }
    throw error;
  }
};

const readNames = async (folder: string): Promise<readonly string[]> => {
  try {
    return await readdir(folder);
  } catch (error) {
    if (hasErrorCode(error, "ENOENT")) {
      return [];
    }
    throw error;
  }
};

/**
 * 図のフォルダ（directory）で、後で送るコメント。1件を1つのファイルにし、名前を変えられた Sagyoba だけが送る。
 * 送ると人が書いたコメントとして AI に渡るので、もらったフォルダに仕込まれたものが送られないよう、図のフォルダには置かない。
 */
export const createDelayedCommentRepository = (directory: string): DelayedCommentRepository => {
  const toFolder = async () => await toFolderConfigPath(directory, "delayed-comments", "");
  const toFile = async (id: CommentId, suffix: string) =>
    path.join(await toFolder(), `${id}${suffix}`);
  return {
    add: async (comment) => {
      await writePrivateJson(await toFile(comment.id, waitingSuffix), comment);
    },
    list: async () => {
      const folder = await toFolder();
      const names = await readNames(folder);
      const comments = await Promise.all(
        names
          .filter((name) => name.endsWith(waitingSuffix))
          .map(async (name): Promise<readonly DelayedComment[]> => {
            const data: unknown = parseJson(await readText(path.join(folder, name)));
            const comment = DelayedCommentSchema.safeParse(data).data;
            return comment === undefined ? [] : [comment];
          }),
      );
      return comments
        .flat()
        .toSorted((one, other) => Date.parse(one.sendAt) - Date.parse(other.sendAt));
    },
    recover: async () => {
      const folder = await toFolder();
      const names = await readNames(folder);
      await Promise.all(
        names
          .filter((name) => name.endsWith(takenSuffix))
          .map(async (name) => {
            const file = path.join(folder, name);
            await tryRename(file, `${file.slice(0, -takenSuffix.length)}${waitingSuffix}`);
          }),
      );
    },
    remove: async (id) => {
      await rm(await toFile(id, waitingSuffix), { force: true });
    },
    take: async (id, send) => {
      const [waiting, taken] = await Promise.all([
        toFile(id, waitingSuffix),
        toFile(id, takenSuffix),
      ]);
      if (!(await tryRename(waiting, taken))) {
        return;
      }
      try {
        await send();
      } catch (error) {
        await tryRename(taken, waiting);
        throw error;
      }
      await rm(taken, { force: true });
    },
  };
};
