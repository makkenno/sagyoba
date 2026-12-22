import { randomUUID } from "node:crypto";
import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import {
  answerFolder,
  AnswersSchema,
  toAnsweredFileName,
  toAnswerPath,
} from "#shared/sync-protocol.ts";
import type { SyncedAnswers } from "#shared/sync-protocol.ts";
import { parseJson } from "#shared/values.ts";
import type { SyncedFileName } from "#shared/values.ts";
import { moveFile } from "../../../adapters/move-file.ts";
import { readEach, readFolderText } from "../../../adapters/read-text.ts";
import { replaceText } from "../../../adapters/replace-text.ts";
import type { AnswerRepository } from "../application/ports.ts";

/** 形の合わない値を細かく並べたファイルは、確かめるだけで大きさの数百倍のメモリを使うので、ほかのファイルより小さくする。 */
const maxMegabytes = 1;

/** HTML の中で選んだものや書いたもののファイルを置くフォルダ。 */
export const toAnswerDirectory = (root: string): string => path.join(root, answerFolder);

export const createAnswerRepository = (root: string): AnswerRepository => {
  const directory = toAnswerDirectory(root);
  const toTarget = (name: SyncedFileName) => path.join(root, toAnswerPath(name));
  const read = async (name: SyncedFileName): Promise<SyncedAnswers> => {
    const { data } = AnswersSchema.safeParse(
      parseJson(await readFolderText(toTarget(name), maxMegabytes)),
    );
    return { answers: data ?? {}, name };
  };
  const prepare = async () => {
    await mkdir(directory, { recursive: true });
  };

  return {
    list: async () => {
      const entries = await readdir(directory);
      const names = entries.flatMap((file) => toAnsweredFileName(file) ?? []);
      return await readEach(names, read);
    },
    move: async (name, target) => {
      await moveFile(toTarget(name), target);
    },
    prepare,
    read,
    replace: async ({ answers, name }) => {
      await prepare();
      const draft = path.join(directory, `${randomUUID()}.draft`);
      await replaceText(draft, toTarget(name), `${JSON.stringify(answers, undefined, 2)}\n`);
    },
  };
};
