import { createHash, randomUUID } from "node:crypto";
import { mkdir, rename } from "node:fs/promises";
import path from "node:path";
import { internalFolder } from "#shared/sync-protocol.ts";
import type { SyncedFile } from "#shared/synced-file.ts";
import { FileRevisionSchema, FileTextSchema } from "#shared/values.ts";
import type { FileRevision, FileText, SyncedFileName } from "#shared/values.ts";
import { createInternalFolder } from "../../../adapters/internal-folder.ts";
import { readEach, readFolderText, readWrittenAt } from "../../../adapters/read-text.ts";
import { replaceText } from "../../../adapters/replace-text.ts";
import { FilePathSchema } from "../../../shared/values.ts";
import type { FileRepository } from "../application/ports.ts";
import { createFolderTree } from "./folder-tree.ts";

const toRevision = (text: FileText): FileRevision =>
  FileRevisionSchema.parse(createHash("sha256").update(text).digest("hex").slice(0, 16));

export const createFileRepository = (directory: string): FileRepository => {
  const internalDirectory = path.join(directory, internalFolder);
  const tree = createFolderTree(directory);
  const read = async (name: SyncedFileName): Promise<SyncedFile | undefined> => {
    const target = await tree.toTarget(name);
    // 読んでいるあいだに書かれたら、次の知らせで新しい時刻になるよう、時刻を先に読む。
    const writtenAt = await readWrittenAt(target);
    const { data: text } = FileTextSchema.safeParse(await readFolderText(target));
    return text === undefined || writtenAt === undefined
      ? undefined
      : { name, revision: toRevision(text), text, writtenAt };
  };
  const replaceFile = async (target: string, text: string) => {
    const draft = path.join(internalDirectory, `${randomUUID()}.draft`);
    await createInternalFolder(directory);
    await replaceText(draft, target, text);
  };

  return {
    changeFolder: tree.change,
    list: async () => {
      await mkdir(directory, { recursive: true });
      const { places } = await tree.readLayout();
      const files = await readEach(
        places.map(({ name }) => name),
        read,
      );
      return files.filter((file) => file !== undefined);
    },
    moveToTrash: async (name, { moveAnswers, moveComments }) => {
      const trash = path.join(internalDirectory, "trash");
      await createInternalFolder(directory);
      await mkdir(trash, { recursive: true });
      const stamp = new Date().toISOString().replaceAll(":", "-");
      await rename(await tree.toTarget(name), path.join(trash, `${stamp}-${name}`));
      await moveComments(FilePathSchema.parse(path.join(trash, `${stamp}-${name}.jsonl`)));
      await moveAnswers(FilePathSchema.parse(path.join(trash, `${stamp}-${name}.json`)));
    },
    prepare: async (aiGuide) => {
      await replaceFile(path.join(internalDirectory, "README.md"), aiGuide);
    },
    read,
    readLayout: tree.readLayout,
    replace: async (name, text, folder) => {
      await replaceFile(await tree.toTarget(name, folder), text);
      return toRevision(text);
    },
    writeState: async (state) => {
      await replaceFile(
        path.join(internalDirectory, "state.json"),
        `${JSON.stringify(state, undefined, 2)}\n`,
      );
    },
  };
};
