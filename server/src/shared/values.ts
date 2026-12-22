import { z } from "zod";
import { WrittenAtSchema } from "#shared/values.ts";
import type { WrittenAt } from "#shared/values.ts";

/** サーバーの中だけで使う値の型。画面と共通のものは、リポジトリの shared/values.ts に置く。 */

/** 時間の長さ。 */
export const MillisecondsSchema = z.number().min(0).brand<"Milliseconds">();
export type Milliseconds = z.infer<typeof MillisecondsSchema>;

/** 1970年からの、ミリ秒で表した時刻。 */
export const InstantSchema = z.number().brand<"Instant">();
export type Instant = z.infer<typeof InstantSchema>;

/** この PC にあるファイルの場所。 */
export const FilePathSchema = z.string().min(1).brand<"FilePath">();
export type FilePath = z.infer<typeof FilePathSchema>;

/** AI や人が読む文書の中身。 */
export const DocumentTextSchema = z.string().brand<"DocumentText">();
export type DocumentText = z.infer<typeof DocumentTextSchema>;

/** AI が読む1行。会話1つを、JSON で表す。 */
export const WaitingLineSchema = z.string().brand<"WaitingLine">();
export type WaitingLine = z.infer<typeof WaitingLineSchema>;

export const toWrittenAt = (instant: Instant): WrittenAt =>
  WrittenAtSchema.parse(new Date(instant).toISOString());
