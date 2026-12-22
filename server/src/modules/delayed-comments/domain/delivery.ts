import type { CommentLog } from "#shared/comment-log.ts";
import type { DelayedComment } from "#shared/delayed-comments.ts";
import { CommentLinesSchema } from "#shared/values.ts";
import type { CommentLines, WrittenAt } from "#shared/values.ts";

/**
 * 今の会話に対して、どうするか。
 * hold は、会話が消されているので送れない。元に戻されたら送る。sent は、もう送ってある。
 */
export type Delivery =
  | { readonly kind: "hold" | "sent" }
  | { readonly kind: "send"; readonly lines: CommentLines };

const toLines = (at: WrittenAt, ...records: readonly object[]): CommentLines =>
  CommentLinesSchema.parse(
    records.map((record) => `${JSON.stringify({ at, by: "user", ...record })}\n`).join(""),
  );

export const toDelivery = (
  { id, place, text }: DelayedComment,
  { deletedThreads, threads }: CommentLog,
  now: WrittenAt,
): Delivery => {
  const isSent = [...threads, ...deletedThreads].some(({ allMessages }) =>
    allMessages.some((message) => message.id === id),
  );
  if (isSent) {
    return { kind: "sent" };
  }
  if (place.kind === "start") {
    return { kind: "send", lines: toLines(now, { id, on: place.on, text }) };
  }
  const thread = threads.find((current) => current.id === place.thread);
  if (thread === undefined) {
    return { kind: "hold" };
  }
  const reply = { id, reply: thread.id, text };
  // 解決した会話のままだと、AI に届かない。
  const lines = thread.isResolved
    ? toLines(now, { reopen: thread.id }, reply)
    : toLines(now, reply);
  return { kind: "send", lines };
};
