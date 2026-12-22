import { z } from "zod";
import type { AiKind } from "#shared/ai-settings.ts";
import { CommentTextSchema } from "#shared/values.ts";
import type { CommentText } from "#shared/values.ts";
import type { Language } from "../../../shared/language.ts";

const maxFailureLength = 600;

/** AI に渡す文。 */
export const AiPromptSchema = z.string().brand<"AiPrompt">();
export type AiPrompt = z.infer<typeof AiPromptSchema>;

/** AI との会話の番号。次に渡すと、会話の続きになる。 */
export const AiSessionSchema = z.string().trim().min(1).brand<"AiSession">();
export type AiSession = z.infer<typeof AiSessionSchema>;

/** AI を動かせなかった理由。 */
export const AiFailureSchema = z.string().trim().min(1).brand<"AiFailure">();
export type AiFailure = z.infer<typeof AiFailureSchema>;

/** AI を1回動かした結果。 */
export type AiRun =
  | {
      readonly kind: "finished";
      readonly session?: AiSession | undefined;
      /** AI の最後の言葉。 */
      readonly text?: CommentText | undefined;
    }
  | { readonly failure: AiFailure; readonly kind: "failed" };

const texts = {
  en: {
    noAnswer: "I finished, but I did not write a reply.",
    stopped: "I was stopped, so I ended here.",
    toFailed: (kind: AiKind) =>
      `I could not reply. Please check that ${kind} works in your terminal.`,
  },
  ja: {
    noAnswer: "終わりましたが、返事がありませんでした。",
    stopped: "途中で止められたので、ここまでで終えました。",
    toFailed: (kind: AiKind) =>
      `返事ができませんでした。ターミナルで ${kind} が動くか、確かめてください。`,
  },
} satisfies Record<Language, object>;

interface FallbackOptions {
  readonly isStopped: boolean;
  readonly kind: AiKind;
  readonly language: Language;
  readonly run: AiRun;
}

/** AI が返事を書かずに終わったときに、代わりに書く文。 */
export const toFallback = ({ isStopped, kind, language, run }: FallbackOptions): CommentText => {
  const { noAnswer, stopped, toFailed } = texts[language];
  if (isStopped) {
    return CommentTextSchema.parse(stopped);
  }
  if (run.kind === "finished") {
    return run.text ?? CommentTextSchema.parse(noAnswer);
  }
  return CommentTextSchema.parse(`${toFailed(kind)}\n\n${run.failure.slice(0, maxFailureLength)}`);
};
