import { z } from "zod";
import { parseCommentLog } from "#shared/comment-log.ts";
import type { CommentThread } from "#shared/comment-log.ts";
import type { SyncedComments } from "#shared/sync-protocol.ts";
import type { UnconfirmedThread } from "#shared/unconfirmed-thread.ts";
import type { CommentId, CommentLines, SyncedFileName } from "#shared/values.ts";
import { isWaitingForAi } from "./waiting-threads.ts";

const KeyPartSchema = z.string().brand<"KeyPart">();

/**
 * 人のコメント1件を見分ける文字。どのファイルの、どの会話の、どんなやり取りの後に、何を書いたかが同じなら、同じになる。
 * 前のやり取りを1件ごとに写すと、長い会話で急に重くなるので、1つ前とのつながりで表す。
 */
export interface MessageKey {
  readonly part: z.infer<typeof KeyPartSchema>;
  readonly previous: MessageKey | undefined;
}

export type CommentConversation = Pick<CommentThread, "allMessages" | "id" | "messages" | "on">;

interface PersonMessage {
  readonly id: CommentId;
  readonly key: MessageKey;
}

/**
 * 会話の中の、人のコメント。消したものも含む。
 * 「はい」だけを別の提案の下に写しても通らないよう、付けた所と、前のやり取りの全部をつないで見分ける。
 */
const toAllPersonMessages = (
  file: SyncedFileName,
  { allMessages, id: thread, on }: CommentConversation,
): readonly PersonMessage[] => {
  const found: PersonMessage[] = [];
  let key: MessageKey = {
    part: KeyPartSchema.parse(JSON.stringify([file, thread, on ?? ""])),
    previous: undefined,
  };
  for (const { at, by, id, text } of allMessages) {
    key = { part: KeyPartSchema.parse(`\n${JSON.stringify([by, at ?? "", text])}`), previous: key };
    if (by === "user") {
      found.push({ id, key });
    }
  }
  return found;
};

/** 会話の中の、消していない、人のコメント。 */
export const toPersonMessages = (
  file: SyncedFileName,
  thread: CommentConversation,
): readonly PersonMessage[] => {
  const shown = new Set(thread.messages.map(({ id }) => id));
  return toAllPersonMessages(file, thread).filter(({ id }) => shown.has(id));
};

/** 消した会話や発言も含める。除くと、元に戻しただけのコメントが、今書いたものに見える。 */
const toMessages = (file: SyncedFileName, text: CommentLines): readonly PersonMessage[] => {
  const { deletedThreads, threads } = parseCommentLog(text);
  return [...threads, ...deletedThreads].flatMap((thread) => toAllPersonMessages(file, thread));
};

/** ファイルの中の、人のコメントの全部。写した先の名前を渡すと、写した先で使う値になる。 */
export const toFileMessages = toMessages;

/** before の後ろに行を足して after にすると増える、人のコメント。 */
export const findWritten = (
  file: SyncedFileName,
  before: CommentLines,
  after: CommentLines,
): readonly MessageKey[] => {
  const known = new Set(toMessages(file, before).map(({ id }) => id));
  return toMessages(file, after).flatMap(({ id, key }) => (known.has(id) ? [] : [key]));
};

/** 人が返事を待っている会話の、人のコメント。 */
export const findWaitingMessages = (
  logs: readonly SyncedComments[],
): readonly (Pick<UnconfirmedThread, "name" | "thread"> & {
  readonly messages: readonly PersonMessage[];
})[] =>
  logs.flatMap(({ name, text }) =>
    parseCommentLog(text)
      .threads.filter((thread) => isWaitingForAi(thread))
      .map((thread) => ({ messages: toPersonMessages(name, thread), name, thread: thread.id })),
  );
