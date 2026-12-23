import { z } from "zod";
import { AiActivityDetailSchema, StepsIdSchema, WrittenAtSchema } from "./values.ts";

/** AI が今していること。say は、作業の途中で AI が話した言葉。 */
export const AiActivitySchema = z
  .object({
    action: z.enum(["edit", "other", "read", "run", "say", "search", "web"]),
    detail: AiActivityDetailSchema.optional(),
  })
  .readonly();
export type AiActivity = z.infer<typeof AiActivitySchema>;

/** 呼ばれた AI が、コメントに応えるまでにしたことの1つ。返事の後で見返せるように残す。 */
const AiStepSchema = z.object({ activity: AiActivitySchema, at: WrittenAtSchema }).readonly();
export type AiStep = z.infer<typeof AiStepSchema>;

/** 古いものから並べる。 */
export const AiStepsSchema = z.array(AiStepSchema).readonly();
export type AiSteps = z.infer<typeof AiStepsSchema>;

export const NamedStepsSchema = z.object({ id: StepsIdSchema }).readonly();

/** 読んだもの。ないか読めなければ、steps は undefined。 */
export const LoadedStepsSchema = z
  .object({ id: StepsIdSchema, steps: AiStepsSchema.optional() })
  .readonly();
export type LoadedSteps = z.infer<typeof LoadedStepsSchema>;
