import { realpath } from "node:fs/promises";
import { z } from "zod";
import { AiInstructionsSchema, FolderPathSchema, parseJson } from "#shared/values.ts";
import type { InstructionsStore } from "../application/ports.ts";
import { readLines, updateLines } from "./config-lines.ts";

/** 1行は、図のフォルダと、そこで渡す指示の JSON。 */
const fileName = "ai-instructions.jsonl";

const LineSchema = z
  .object({ directory: FolderPathSchema, instructions: AiInstructionsSchema })
  .readonly();

const parseLine = (line: string) => LineSchema.safeParse(parseJson(line)).data;

/** 図のフォルダ（directory）で、AI に渡す指示。 */
export const createInstructionsStore = (directory: string): InstructionsStore => {
  // 画面のサーバーと、待つコマンドで、フォルダの書き方が違っても、同じ指示を読めるようにする。
  const toKey = async () => await realpath(directory);
  return {
    read: async () => {
      const [key, lines] = await Promise.all([toKey(), readLines(fileName)]);
      const found = lines.map((line) => parseLine(line)).find((line) => line?.directory === key);
      return found?.instructions ?? AiInstructionsSchema.parse("");
    },
    write: async (instructions) => {
      const key = await toKey();
      await updateLines(fileName, (lines) => [
        ...lines.filter((line) => parseLine(line)?.directory !== key),
        ...(instructions === "" ? [] : [JSON.stringify({ directory: key, instructions })]),
      ]);
    },
  };
};
