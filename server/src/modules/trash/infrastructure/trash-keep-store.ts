import { z } from "zod";
import { TrashKeepSchema } from "#shared/trash.ts";
import { parseJson } from "#shared/values.ts";
import { toConfigPath } from "../../../adapters/config-path.ts";
import { writePrivateJson } from "../../../adapters/folder-config.ts";
import { readText } from "../../../adapters/read-text.ts";
import type { TrashKeepStore } from "../application/ports.ts";

const SettingSchema = z.object({ keep: TrashKeepSchema }).readonly();

const toFile = () => toConfigPath("trash.json");

/** 消すまでの日数。この PC の、どのフォルダでも同じ。 */
export const createTrashKeepStore = (): TrashKeepStore => ({
  read: async () => {
    const text = await readText(toFile());
    if (text === undefined) {
      return "30";
    }
    // 読めない設定のまま消すと戻せないので、選び直すまでは消さない。
    return SettingSchema.safeParse(parseJson(text)).data?.keep ?? "never";
  },
  write: async (keep) => {
    await writePrivateJson(toFile(), { keep });
  },
});
