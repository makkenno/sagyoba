/** コメントのファイルを読んでいる途中の形。 */
import { z } from "zod";
import type {
  CommentClaim,
  CommentMessage,
  CommentReaction,
  CommentSteps,
  CommentTarget,
  CommentThread,
  WrittenComment,
} from "./comment-log.ts";
import type { CommentId } from "./values.ts";

/** だれが、どの絵文字を付けたか。 */
export const ReactionKeySchema = z.string().brand<"ReactionKey">();
type ReactionKey = z.infer<typeof ReactionKeySchema>;

/** 読んでいる途中の発言。同じ人の同じリアクションは、1つにまとめる。 */
export type ReadingMessage = {
  isReadByAi: boolean;
  readonly reactions: Map<ReactionKey, CommentReaction>;
  steps: CommentSteps | undefined;
  readonly written: WrittenComment;
};

/**
 * 1行ずつ重ねている会話。消した発言も、まだ除いていない。
 * 行ごとに会話を写すと、長い会話で読むのが急に遅くなるので、その場で書き換える。
 */
export type ReadingThread = {
  claim: CommentClaim | undefined;
  readonly id: CommentId;
  isResolved: boolean;
  readonly messages: ReadingMessage[];
  readonly on: CommentTarget;
  readonly review: readonly CommentId[] | undefined;
  /** AI がまだ読んでいない発言。 */
  readonly unread: ReadingMessage[];
};

/** 読んでいる途中の会話。 */
export type Reading = {
  readonly deletedIds: Set<CommentId>;
  /** 発言と、それがある会話。 */
  readonly messages: Map<
    CommentId,
    { readonly message: ReadingMessage; readonly thread: ReadingThread }
  >;
  readonly threads: Map<CommentId, ReadingThread>;
};

/** 読み終えた会話。 */
export function toThread(
  { claim, id: threadId, isResolved, messages, on, review }: ReadingThread,
  deletedIds: ReadonlySet<CommentId>,
): CommentThread {
  const allMessages = messages.map(({ isReadByAi, reactions, steps, written }): CommentMessage => {
    const shared = {
      reactions: [...reactions.values()],
      ...(steps === undefined ? {} : { steps }),
    };
    return written.by === "user"
      ? { ...written, ...shared, isReadByAi }
      : { ...written, ...shared };
  });
  return {
    allMessages,
    claim,
    id: threadId,
    isResolved,
    // はじめのコメントの ID は会話の ID と同じで、消すと会話ごと消える。
    messages: allMessages.filter(({ id }) => id === threadId || !deletedIds.has(id)),
    on,
    ...(review === undefined ? {} : { review }),
  };
}
