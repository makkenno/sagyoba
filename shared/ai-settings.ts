import { z } from "zod";
import { AiEffortSchema, AiModelSchema } from "./values.ts";

/** 画面から呼べる AI。 */
export const aiKinds = ["claude", "codex", "gemini"] as const;
export const AiKindSchema = z.enum(aiKinds);
export type AiKind = z.infer<typeof AiKindSchema>;

/** 画面に出す名前。呼んだ AI も、この名前で名乗る。 */
export const aiLabels: Readonly<Record<AiKind, string>> = {
  claude: "Claude",
  codex: "Codex",
  gemini: "Gemini",
};

/** 呼ぶ AI ごとに選ぶ設定。選んでいないものは、この PC の設定のままにする。 */
export const AiSettingsSchema = z
  .object({ effort: AiEffortSchema.optional(), model: AiModelSchema.optional() })
  .readonly();
export type AiSettings = z.infer<typeof AiSettingsSchema>;

/** 選べるモデルと、そのモデルで使える考える深さ。浅い順に並べる。 */
export const AiModelChoiceSchema = z
  .object({ efforts: z.array(AiEffortSchema).readonly(), name: AiModelSchema })
  .readonly();
export type AiModelChoice = z.infer<typeof AiModelChoiceSchema>;
