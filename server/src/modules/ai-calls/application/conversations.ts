import type { CommentId } from "#shared/values.ts";
import type { Clock } from "../../../shared/clock.ts";
import type { Instant } from "../../../shared/values.ts";
import type { WaitingThread } from "../../comments/public.ts";
import type { AiSession } from "../domain/ai-run.ts";

/**
 * これより間が空いたら、AI の会話を新しく始める。
 * AI の側のキャッシュが切れていて、続けると、それまでの全部を読み直すことになる。
 */
const keepMilliseconds = 60 * 60_000;

export interface Conversation {
  /** AI に渡した、最後の言葉。 */
  readonly lastSent: CommentId | undefined;
  readonly session: AiSession;
}

export type Conversations = ReturnType<typeof createConversations>;

const toKey = ({ file, thread }: WaitingThread) => JSON.stringify([file, thread]);

/** コメントの会話ごとの、AI との会話。別の話が混ざらず、長くなりすぎないように分ける。 */
export const createConversations = (clock: Pick<Clock, "now">) => {
  const kept = new Map<string, Conversation & { readonly usedAt: Instant }>();
  const forgetOld = () => {
    for (const [key, { usedAt }] of kept) {
      if (clock.now() - usedAt >= keepMilliseconds) {
        kept.delete(key);
      }
    }
  };

  return {
    recall: (waiting: WaitingThread): Conversation | undefined => {
      forgetOld();
      return kept.get(toKey(waiting));
    },
    /** session がなければ続けられないので、次は新しく始める。 */
    remember: (
      waiting: WaitingThread,
      session: AiSession | undefined,
      lastSent: CommentId | undefined,
    ): void => {
      if (session === undefined) {
        kept.delete(toKey(waiting));
      } else {
        kept.set(toKey(waiting), { lastSent, session, usedAt: clock.now() });
      }
    },
  };
};
