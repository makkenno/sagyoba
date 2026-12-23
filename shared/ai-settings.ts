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

/** 選べる、画面から同時に呼べる AI の数の上限。多いほど、PC の負荷と AI の利用量が増える。 */
export const maxAiCallLimit = 8;

/** 画面から同時に呼べる AI の数。押し間違いで、たくさん動かさないために決める。 */
export const AiCallLimitSchema = z.int().min(1).max(maxAiCallLimit).brand<"AiCallLimit">();
export type AiCallLimit = z.infer<typeof AiCallLimitSchema>;

/** 選んでいないときの数。 */
export const defaultAiCallLimit = AiCallLimitSchema.parse(4);
