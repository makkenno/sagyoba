import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { AiStepsSchema } from "#shared/ai-activity.ts";
import { stepsFolder } from "#shared/steps-path.ts";
import { parseJson, StepsIdSchema } from "#shared/values.ts";
import { createInternalFolder } from "../../../adapters/internal-folder.ts";
import { readFolderText } from "../../../adapters/read-text.ts";
import type { StepsStore } from "../application/ports.ts";

/** AI がしたことを、図のフォルダの中に、返事ごとに1つのファイルで残す。 */
export const createStepsStore = (directory: string): StepsStore => {
  const folder = path.join(directory, stepsFolder);
  return {
    read: async (id) => {
      const text = await readFolderText(path.join(folder, `${id}.json`));
      return AiStepsSchema.safeParse(parseJson(text)).data;
    },
    save: async (steps) => {
      const id = StepsIdSchema.parse(randomUUID());
      await createInternalFolder(directory);
      await mkdir(folder, { recursive: true });
      await writeFile(path.join(folder, `${id}.json`), JSON.stringify(steps), { flag: "wx" });
      return id;
    },
  };
};
