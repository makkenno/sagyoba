import { z } from "zod";
import { AiCallLimitSchema, defaultAiCallLimit } from "#shared/ai-settings.ts";
import { parseJson } from "#shared/values.ts";
import { toConfigPath } from "../../../adapters/config-path.ts";
import { writePrivateJson } from "../../../adapters/folder-config.ts";
import { readText } from "../../../adapters/read-text.ts";
import type { CallLimitStore } from "../application/ports.ts";

const SettingSchema = z.object({ limit: AiCallLimitSchema }).readonly();

const toFile = () => toConfigPath("ai-call-limit.json");

/** 画面から同時に呼べる AI の数。この PC の、どのフォルダでも同じ。 */
export const createCallLimitStore = (): CallLimitStore => ({
  read: async () => {
    const text = await readText(toFile());
    return SettingSchema.safeParse(parseJson(text)).data?.limit ?? defaultAiCallLimit;
  },
  write: async (limit) => {
    await writePrivateJson(toFile(), { limit });
  },
});
