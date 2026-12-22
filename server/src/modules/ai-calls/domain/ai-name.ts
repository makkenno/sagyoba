import { aiLabels } from "#shared/ai-settings.ts";
import type { AiKind } from "#shared/ai-settings.ts";
import { AiNameSchema } from "#shared/values.ts";
import type { AiName } from "#shared/values.ts";

/** 「@名前」で呼び分けられるよう、使っていない名前にする。 */
export const toFreeName = (kind: AiKind, used: readonly AiName[]): AiName => {
  const base = aiLabels[kind];
  let name = AiNameSchema.parse(base);
  for (let number = 2; used.includes(name); number += 1) {
    name = AiNameSchema.parse(`${base}${String(number)}`);
  }
  return name;
};
