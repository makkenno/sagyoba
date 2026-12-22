import { lstatSync } from "node:fs";
import { appendFile, mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { commentFolder, toCommentedFileName, toCommentPath } from "#shared/sync-protocol.ts";
import type { SyncedComments } from "#shared/sync-protocol.ts";
import { CommentLinesSchema } from "#shared/values.ts";
import type { SyncedFileName } from "#shared/values.ts";
import { moveFile } from "../../../adapters/move-file.ts";
import { readEach, readFolderText } from "../../../adapters/read-text.ts";
import type { CommentRepository } from "../application/ports.ts";

/** コメントのファイルを置くフォルダ。 */
export const toCommentDirectory = (root: string): string => path.join(root, commentFolder);

export const createCommentRepository = (root: string): CommentRepository => {
  const directory = toCommentDirectory(root);
  const toTarget = (name: SyncedFileName) => path.join(root, toCommentPath(name));
  const read = async (name: SyncedFileName): Promise<SyncedComments> => ({
    name,
    text: CommentLinesSchema.parse((await readFolderText(toTarget(name))) ?? ""),
  });
  const prepare = async () => {
    await mkdir(directory, { recursive: true });
  };

  return {
    // 前の行は書き直さないので、AI が同時に足した行も消えない。
    append: async ({ name, text }) => {
      await prepare();
      const status = lstatSync(toTarget(name), { throwIfNoEntry: false });
      // リンクの先に書くと、フォルダの外のファイルを変えてしまう。
      if (status !== undefined && !status.isFile()) {
        throw new Error(`${toTarget(name)} is not a regular file, so the comment was not saved.`);
      }
      const { text: before } = await read(name);
      // AI が最後の改行を書き忘れていても、行がつながらないようにする。
      const separator = before === "" || before.endsWith("\n") ? "" : "\n";
      await appendFile(toTarget(name), `${separator}${text}`);
    },
    list: async () => {
      const entries = await readdir(directory);
      const names = entries.flatMap((file) => toCommentedFileName(file) ?? []);
      return await readEach(names, read);
    },
    move: async (name, target) => {
      await moveFile(toTarget(name), target);
    },
    prepare,
    read,
  };
};
