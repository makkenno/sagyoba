import type { z } from "zod";
import {
  ReactionKeySchema,
  toThread,
  type Reading,
  type ReadingMessage,
  type ReadingThread,
} from "./comment-log-reading.ts";
import {
  DeletionLineSchema,
  LineSchema,
  ReactionLineSchema,
  ReadLineSchema,
  ReplyLineSchema,
  ResolutionLineSchema,
  StepsLineSchema,
  ThreadLineSchema,
  type CommentedLinkSchema,
  type CommentTargetSchema,
} from "./comment-line-schemas.ts";
import {
  AiNameSchema,
  CommentIdSchema,
  LineNumberSchema,
  parseJson,
  type AiName,
  type CommentId,
  type CommentLines,
  type CommentText,
  type Emoji,
  type LineNumber,
  type StepCount,
  type StepsId,
  type Suggestion,
  type WrittenAt,
} from "./values.ts";

/** 図の線。label は、同じ向きの線が何本もあるときに見分けるために使う。 */
export type CommentedLink = z.infer<typeof CommentedLinkSchema>;

/** コメントを付けた所。ファイルに書いた名前で指す。図の全体なら undefined。 */
export type CommentTarget = z.infer<typeof CommentTargetSchema>;

/** 書いた人。名前があるのは AI だけで、名乗らない AI もいる。 */
export type CommentAuthor =
  | { readonly by: "ai"; readonly name: AiName | undefined }
  | { readonly by: "user" };

export type CommentReaction = CommentAuthor & { readonly emoji: Emoji };

/** 会話に応えている途中の AI。at は、最後に印を付けた時刻。 */
export type CommentClaim = { readonly at: WrittenAt | undefined; readonly name: AiName };

/** 担当の AI が止まっても、ほかの AI が引き継げるようになるまでの時間。 */
const claimMilliseconds = 10 * 60 * 1000;

/** AI がその返事までにしたこと。中身は、見るときに読む。 */
export type CommentSteps = { readonly count: StepCount; readonly id: StepsId };

type WrittenMessage = {
  readonly at: WrittenAt | undefined;
  readonly id: CommentId;
  readonly reactions: readonly CommentReaction[];
  /** 画面から呼んだ AI の返事だけにある。 */
  readonly steps?: CommentSteps;
  /** 人の次の一言の候補。使うのは、AI が書いたものだけ。 */
  readonly suggestion: Suggestion | undefined;
  readonly text: CommentText;
};

/** 行に書いてあった発言。 */
export type WrittenComment = CommentAuthor & Omit<WrittenMessage, "reactions" | "steps">;

/** 会話の中の1件。AI が読んだかどうかがあるのは、人が書いたものだけ。 */
export type CommentMessage =
  | (Extract<CommentAuthor, { readonly by: "ai" }> & WrittenMessage)
  | (Extract<CommentAuthor, { readonly by: "user" }> &
      WrittenMessage & { readonly isReadByAi: boolean });

export type CommentThread = {
  /** 消した発言も含む、書いた順の全部。人が確かめたときの前後関係を、見比べるのに使う。 */
  readonly allMessages: readonly CommentMessage[];
  /** 人のコメントに、名前を付けて先に「読んだ」と書いた AI。人が書き足しても変わらない。返事かリアクションをするとなくなる。 */
  readonly claim: CommentClaim | undefined;
  readonly id: CommentId;
  readonly isResolved: boolean;
  readonly messages: readonly CommentMessage[];
  readonly on: CommentTarget;
  /** この会話で、まとめて頼んだ会話。レビューを頼んだ会話にだけある。 */
  readonly review?: readonly CommentId[];
};

export type CommentLog = {
  /** 消した会話。行は残っているので、元に戻せる。 */
  readonly deletedThreads: readonly CommentThread[];
  readonly threads: readonly CommentThread[];
  /** 決まりに合わなくて読み飛ばした行の番号。 */
  readonly unreadableLines: readonly LineNumber[];
};

/**
 * コメントのファイルを読む。1行が1つの JSON で、後ろに足していくだけなので、
 * 画面と AI が同時に書いても、どちらの行も残る。形は .sagyoba/README.md に書いてある。
 */
export function parseCommentLog(text: CommentLines): CommentLog {
  const reading: Reading = { deletedIds: new Set(), messages: new Map(), threads: new Map() };
  const unreadableLines: LineNumber[] = [];
  for (const [index, line] of text.split("\n").entries()) {
    if (line.trim() === "") continue;
    const lineNumber = LineNumberSchema.parse(index + 1);
    if (!applyLine(reading, parseJson(line), lineNumber)) unreadableLines.push(lineNumber);
  }
  const { deletedIds, threads } = reading;
  const shown = [...threads.values()].map((thread) => toThread(thread, deletedIds));
  return {
    deletedThreads: shown.filter(({ id }) => deletedIds.has(id)),
    threads: shown.filter(({ id }) => !deletedIds.has(id)),
    unreadableLines,
  };
}

/** 1行を重ねる。読めない行や、ない会話を指す行なら false。 */
function applyLine(reading: Reading, json: unknown, lineNumber: LineNumber): boolean {
  const { data: line } = LineSchema.safeParse(json);
  if (line === undefined) return false;
  if (("delete" in line || "restore" in line) && applyDeletion(reading, line)) return true;
  if ("steps" in line && applySteps(reading, line)) return true;
  return applyMark(reading, line) || applyWritten(reading, line, lineNumber);
}

/** 削除と、その取り消しの行を重ねる。ないコメントを指す行なら false。 */
function applyDeletion({ deletedIds, messages }: Reading, line: object): boolean {
  const { data } = DeletionLineSchema.safeParse(line);
  if (data === undefined) return false;
  const id = "delete" in data ? data.delete : data.restore;
  if (!messages.has(id)) return false;
  if ("delete" in data) deletedIds.add(id);
  else deletedIds.delete(id);
  return true;
}

/** 既読とリアクションの行を重ねる。ほかの行か、ないコメントを指す行なら false。 */
function applyMark(reading: Reading, line: object): boolean {
  if ("read" in line) return applyRead(reading, line);
  return ("react" in line || "unreact" in line) && applyReaction(reading, line);
}

function applyRead({ threads }: Reading, line: object): boolean {
  const { data } = ReadLineSchema.safeParse(line);
  const thread = data === undefined ? undefined : threads.get(data.read);
  if (data === undefined || thread === undefined) return false;
  const author = toAuthor(data);
  if (author.by === "ai") {
    markReadByAi(thread);
    thread.claim = toClaim(thread, author.name, data.at);
  }
  return true;
}

/** 先に名前を書いた AI が担当になる。時間が過ぎていれば、次の AI に移る。 */
function toClaim(
  { claim, messages }: ReadingThread,
  name: AiName | undefined,
  at: WrittenAt | undefined,
): CommentClaim | undefined {
  if (name === undefined || messages.at(-1)?.written.by !== "user") return claim;
  return claim === undefined || claim.name === name || isExpired(claim, at) ? { at, name } : claim;
}

/** at の時点で、担当がほかの AI に移れるか。 */
export function isExpired(claim: CommentClaim, at: WrittenAt | undefined): boolean {
  if (claim.at === undefined || at === undefined) return false;
  return Date.parse(at) - Date.parse(claim.at) > claimMilliseconds;
}

function applyReaction({ messages }: Reading, line: object): boolean {
  const { data } = ReactionLineSchema.safeParse(line);
  if (data === undefined) return false;
  const isAdded = "react" in data;
  const found = messages.get(isAdded ? data.react : data.unreact);
  if (found === undefined) return false;
  const { message, thread } = found;
  const reaction: CommentReaction = { ...toAuthor(data), emoji: data.emoji };
  const author = reaction.by === "ai" ? [reaction.by, reaction.name] : [reaction.by];
  const key = ReactionKeySchema.parse(JSON.stringify([reaction.emoji, ...author]));
  message.reactions.delete(key);
  if (isAdded) message.reactions.set(key, reaction);
  if (reaction.by === "ai") {
    markReadByAi(thread);
    // AI のリアクションは返事の代わりなので、担当も終わる。
    if (isAdded) thread.claim = undefined;
  }
  return true;
}

/** AI が書いたか読んだら、ここまでの会話を AI が読んだことにする。 */
function markReadByAi(thread: ReadingThread): void {
  for (const message of thread.unread) message.isReadByAi = true;
  thread.unread.length = 0;
}

/** AI がしたことの行を重ねる。ないコメントを指す行なら false。 */
function applySteps({ messages }: Reading, line: object): boolean {
  const { data } = StepsLineSchema.safeParse(line);
  const found = data === undefined ? undefined : messages.get(data.of);
  if (data === undefined || found === undefined) return false;
  found.message.steps = { count: data.count, id: data.steps };
  return true;
}

/** 発言か、解決の行を重ねる。 */
function applyWritten(reading: Reading, line: object, lineNumber: LineNumber): boolean {
  if ("resolve" in line || "reopen" in line) return applyResolution(reading, line);
  if ("reply" in line) return applyReply(reading, line, lineNumber);
  const { data } = ThreadLineSchema.safeParse(line);
  if (data === undefined) return false;
  const message = toMessage(reading, data, lineNumber);
  const { id } = message.written;
  const thread: ReadingThread = {
    claim: undefined,
    id,
    isResolved: false,
    messages: [message],
    on: data.on,
    review: data.review,
    unread: [message],
  };
  reading.threads.set(id, thread);
  reading.messages.set(id, { message, thread });
  return true;
}

function applyResolution({ threads }: Reading, line: object): boolean {
  const { data } = ResolutionLineSchema.safeParse(line);
  if (data === undefined) return false;
  const isResolved = "resolve" in data;
  const thread = threads.get(isResolved ? data.resolve : data.reopen);
  if (thread === undefined) return false;
  thread.isResolved = isResolved;
  return true;
}

function applyReply(reading: Reading, line: object, lineNumber: LineNumber): boolean {
  const { data } = ReplyLineSchema.safeParse(line);
  const thread = data === undefined ? undefined : reading.threads.get(data.reply);
  if (data === undefined || thread === undefined) return false;
  const message = toMessage(reading, data, lineNumber);
  // 人が書き足しても、引き受けた AI が続けて応える。
  if (message.written.by === "ai") {
    markReadByAi(thread);
    thread.claim = undefined;
  }
  thread.messages.push(message);
  thread.unread.push(message);
  reading.messages.set(message.written.id, { message, thread });
  return true;
}

/** ID がないか、もう使われていたら、行の番号で呼ぶ。 */
function toMessage(
  { messages }: Reading,
  line: Omit<z.infer<typeof ThreadLineSchema>, "on" | "review">,
  lineNumber: LineNumber,
): ReadingMessage {
  const { at, suggest: suggestion, text } = line;
  const id =
    line.id === undefined || messages.has(line.id)
      ? CommentIdSchema.parse(`line-${lineNumber}`)
      : line.id;
  return {
    isReadByAi: false,
    reactions: new Map(),
    steps: undefined,
    written: { ...toAuthor(line), at, id, suggestion, text },
  };
}

/** 画面で書いた行には必ず user と入るので、書き忘れは AI のものとみなす。 */
function toAuthor({ by, name }: { readonly by?: unknown; readonly name?: unknown }): CommentAuthor {
  return by === "user" ? { by } : { by: "ai", name: AiNameSchema.safeParse(name).data };
}

/** AI の返事が最後で、まだ解決していない会話。 */
export function isWaitingForUser(thread: CommentThread): boolean {
  return !thread.isResolved && thread.messages.at(-1)?.by === "ai";
}

/** あなたの言葉が最後で、AI がまだ読んでいない会話。 */
export function isUnreadByAi(thread: CommentThread): boolean {
  const last = thread.messages.at(-1);
  return last?.by === "user" && !last.isReadByAi;
}
