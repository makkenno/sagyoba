import { z } from "zod";
import { AiActivityDetailSchema } from "./values.ts";

/** AI が今していること。say は、作業の途中で AI が話した言葉。 */
export const AiActivitySchema = z
  .object({
    action: z.enum(["edit", "other", "read", "run", "say", "search", "web"]),
    detail: AiActivityDetailSchema.optional(),
  })
  .readonly();
export type AiActivity = z.infer<typeof AiActivitySchema>;
