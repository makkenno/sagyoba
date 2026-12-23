import { z } from "zod";
import {
  AiCallLimitSchema,
  AiKindSchema,
  AiModelChoiceSchema,
  AiSettingsSchema,
} from "./ai-settings.ts";
import { AiNameSchema, FolderPathSchema, TypedFolderSchema } from "./values.ts";

export const AiRequestSchema = z
  .object({ kind: AiKindSchema, settings: AiSettingsSchema })
  .readonly();

/** 画面から同時に呼べる AI の数を変える。 */
export const AiLimitChangeSchema = z.object({ limit: AiCallLimitSchema }).readonly();

/** 画面から呼べる AI と、今いる AI。 */
export const AiCallsSchema = z
  .object({
    /** AI を確認なしで動かしてよいと、使う人が許可したフォルダ。 */
    allowedFolders: z.array(FolderPathSchema).readonly(),
    /** 次に呼ぶ AI を動かすフォルダ。 */
    folder: FolderPathSchema,
    /** この PC に入っている AI。 */
    kinds: z.array(AiKindSchema).readonly(),
    /** 画面から同時に呼べる AI の数。 */
    limit: AiCallLimitSchema,
    /** 最後に入力されたが、見つからなかったフォルダ。 */
    missingFolder: TypedFolderSchema.optional(),
    /** 選べるモデルの候補。ここにない名前も使える。 */
    models: z
      .object({
        claude: z.array(AiModelChoiceSchema).readonly(),
        codex: z.array(AiModelChoiceSchema).readonly(),
        gemini: z.array(AiModelChoiceSchema).readonly(),
      })
      .readonly(),
    /** 画面から呼んで、今いる AI の名前。 */
    names: z.array(AiNameSchema).readonly(),
    /** 画面から呼んで、今いる AI の設定。 */
    settings: z
      .array(z.object({ name: AiNameSchema, settings: AiSettingsSchema }).readonly())
      .readonly(),
  })
  .readonly();
