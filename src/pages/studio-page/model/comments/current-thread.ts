import type { CommentThread } from "#shared/comment-log.ts";

/** 会話だけのノートで、今話している会話。解決していないもののうち、最後のもの。 */
export function findCurrentThread(threads: readonly CommentThread[]): CommentThread | undefined {
  return threads.findLast(({ isResolved }) => !isResolved);
}
