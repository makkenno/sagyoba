/** コメントのファイルの、1行ごとの形。 */
import { z } from "zod";
import { DiffLineNumberSchema, DiffPathSchema } from "./diff-values.ts";
import {
  CommentIdSchema,
  CommentTextSchema,
  ElementNameSchema,
  EmojiSchema,
  LinkLabelSchema,
  orMissing,
  QuoteContextSchema,
  QuoteSchema,
  StepCountSchema,
  StepsIdSchema,
  SuggestionSchema,
  WrittenAtSchema,
} from "./values.ts";

/** 線を指す。label は、同じ向きの線が何本もあるときに見分けるために使う。 */
export const CommentedLinkSchema = z
  .object({ from: ElementNameSchema, label: LinkLabelSchema.optional(), to: ElementNameSchema })
  .readonly();

/** ノートか HTML の文を指す。before と after は、同じ文がほかにもあるときに見分けるために使う。 */
export const QuotedTextSchema = z
  .object({
    after: QuoteContextSchema.optional(),
    before: QuoteContextSchema.optional(),
    quote: QuoteSchema,
  })
  .readonly();

/** 差分の行番号が、変更前と変更後のどちらのファイルのものか。 */
const DiffSideSchema = z.enum(["after", "before"]);

/** 差分の行を指す。続いた行なら、終わりの行も書く。endSide は、始まりと違う側のときだけ書く。 */
export const DiffLinesTargetSchema = z
  .object({
    endLine: DiffLineNumberSchema.optional(),
    endSide: DiffSideSchema.optional(),
    line: DiffLineNumberSchema,
    path: DiffPathSchema,
    side: DiffSideSchema,
  })
  .readonly();

/** コメントを付けた所。ファイルに書いた名前で指す。図の全体なら undefined。 */
export const CommentTargetSchema = z
  .union([ElementNameSchema, QuotedTextSchema, DiffLinesTargetSchema, CommentedLinkSchema])
  .optional();

/** 書き忘れや間違いがあっても、残りは読めるようにする欄。 */
const writerFields = {
  at: orMissing(WrittenAtSchema),
  by: z.unknown().optional(),
  name: z.unknown().optional(),
};

/** どの行も、JSON のオブジェクトになる。 */
export const LineSchema = z.looseObject({});

export const DeletionLineSchema = z.union([
  z.object({ delete: CommentIdSchema }),
  z.object({ restore: CommentIdSchema }),
]);
export const ReadLineSchema = z.object({ ...writerFields, read: CommentIdSchema });
export const ReactionLineSchema = z.union([
  z.object({ ...writerFields, emoji: EmojiSchema, react: CommentIdSchema }),
  z.object({ ...writerFields, emoji: EmojiSchema, unreact: CommentIdSchema }),
]);
export const ResolutionLineSchema = z.union([
  z.object({ resolve: CommentIdSchema }),
  z.object({ reopen: CommentIdSchema }),
]);
/** AI がしたことを、返事に結び付ける。of は返事の ID で、中身は別のファイルにある。 */
export const StepsLineSchema = z.object({
  count: StepCountSchema,
  of: CommentIdSchema,
  steps: StepsIdSchema,
});
const messageFields = {
  ...writerFields,
  id: orMissing(CommentIdSchema),
  suggest: orMissing(SuggestionSchema),
  text: CommentTextSchema,
};
export const ReplyLineSchema = z.object({ ...messageFields, reply: CommentIdSchema });
export const ThreadLineSchema = z.object({
  ...messageFields,
  on: CommentTargetSchema,
  /** まとめて頼んだ会話の ID。 */
  review: orMissing(z.array(CommentIdSchema).readonly()),
});
