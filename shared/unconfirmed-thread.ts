import { z } from "zod";
import type { CommentThread } from "./comment-log.ts";
import { CommentIdSchema, SyncedFileNameSchema } from "./values.ts";

/**
 * この PC の画面で書いた記録のない「人のコメント」が入っていて、AI に渡すのを止めている会話。
 * もらったフォルダに仕込まれた指示かもしれないので、人が中身を確かめるまで渡さない。
 */
const unconfirmedFields = {
  /** 記録のないコメント。 */
  messages: z.array(CommentIdSchema).readonly(),
  name: SyncedFileNameSchema,
  thread: CommentIdSchema,
};
export const UnconfirmedThreadSchema = z.object(unconfirmedFields).readonly();
export type UnconfirmedThread = z.infer<typeof UnconfirmedThreadSchema>;

/** 会話の中身の全部を表す文字。 */
const ThreadContentSchema = z.string().brand<"ThreadContent">();

/** 人が中身を確かめた会話。押す直前にファイルが書き換わっても、読んでいない文を通さないよう、画面に出ていた中身も送る。 */
export const ConfirmedThreadSchema = z
  .object({ ...unconfirmedFields, content: ThreadContentSchema })
  .readonly();
export type ConfirmedThread = z.infer<typeof ConfirmedThreadSchema>;

/** 画面とサーバーが、同じ中身を見ているかを比べる文字にする。 */
export const toThreadContent = ({
  messages,
  on,
}: Pick<CommentThread, "messages" | "on">): z.infer<typeof ThreadContentSchema> =>
  ThreadContentSchema.parse(
    JSON.stringify([on ?? "", messages.map(({ at, by, id, text }) => [id, by, at ?? "", text])]),
  );
