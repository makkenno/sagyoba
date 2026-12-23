import { parseCommentLog } from "#shared/comment-log.ts";
import type { CommentThread } from "#shared/comment-log.ts";
import { CommentIdSchema, CommentLinesSchema, parseJson } from "#shared/values.ts";
import type { CommentId, CommentLines } from "#shared/values.ts";
import { isWaitingForAi } from "./waiting-threads.ts";

const toId = (value: unknown): CommentId | undefined => CommentIdSchema.safeParse(value).data;

/** ほかのコメントを指す欄。 */
const pointers = [
  "delete",
  "of",
  "react",
  "read",
  "reopen",
  "reply",
  "resolve",
  "restore",
  "unreact",
];

/** 返事を待っている会話の、最後の返事より後の発言。 */
const toUnanswered = (thread: CommentThread): readonly CommentId[] => {
  if (!isWaitingForAi(thread)) {
    return [];
  }
  const answer = thread.messages.findLast(
    ({ by, reactions }) => by === "ai" || reactions.some((reaction) => reaction.by === "ai"),
  );
  const start = thread.allMessages.findIndex(({ id }) => id === answer?.id) + 1;
  return thread.allMessages.slice(start).map(({ id }) => id);
};

/** 1行に書いてある発言の ID と、指しているコメントの ID。同じ ID が2回使われていたら、後のものは行の番号で呼ぶ。 */
const toLineIds = (
  line: unknown,
  lineId: CommentId,
  used: ReadonlySet<CommentId>,
): { readonly own: CommentId | undefined; readonly pointed: readonly CommentId[] } => {
  const json = parseJson(line);
  const fields = new Map<string, unknown>(
    typeof json === "object" && json !== null ? Object.entries(json) : [],
  );
  const written = toId(fields.get("id")) ?? lineId;
  const own = used.has(written) ? lineId : written;
  return {
    own: fields.has("text") ? own : undefined,
    pointed: pointers.flatMap((name) => toId(fields.get(name)) ?? []),
  };
};

/**
 * 複製したファイルに写すコメント。まだ返事のない発言は除く。写すと、AI が元と複製の両方で同じ頼みに応えてしまう。
 * ID のない発言は行の番号で呼ぶので、除いた行は空の行にして、番号を変えない。
 */
export const toCopiedComments = (text: CommentLines): CommentLines => {
  const dropped = new Set(parseCommentLog(text).threads.flatMap((thread) => toUnanswered(thread)));
  const used = new Set<CommentId>();
  const lines = text.split("\n").map((line, index) => {
    const lineId = CommentIdSchema.parse(`line-${String(index + 1)}`);
    const { own, pointed } = toLineIds(line, lineId, used);
    if (own !== undefined) {
      used.add(own);
    }
    return [own, ...pointed].some((id) => id !== undefined && dropped.has(id)) ? "" : line;
  });
  return CommentLinesSchema.parse(lines.join("\n"));
};
