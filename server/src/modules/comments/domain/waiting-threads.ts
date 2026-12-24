import { isExpired, parseCommentLog } from "#shared/comment-log.ts";
import type {
  CommentLog,
  CommentMessage,
  CommentTarget,
  CommentThread,
} from "#shared/comment-log.ts";
import { isMentioned } from "#shared/mentions.ts";
import { showInvisible } from "#shared/show-invisible.ts";
import { toCommentPath } from "#shared/sync-protocol.ts";
import type { AiPresence, SyncedComments } from "#shared/sync-protocol.ts";
import type {
  AiName,
  CommentId,
  CommentLines,
  CommentText,
  ShownText,
  SyncedFileName,
  WrittenAt,
} from "#shared/values.ts";
import { toWrittenAt, WaitingLineSchema } from "../../../shared/values.ts";
import type { Instant, WaitingLine } from "../../../shared/values.ts";
import type { DiffExcerpt } from "./diff-excerpt.ts";

/** 最後に返事をした AI が作業中のとき、ほかの AI が代わりに応えるまでの時間。 */
const partnerMilliseconds = 30_000;

/** 人が返事を待っている会話。 */
export type WaitingThread = Pick<CommentThread, "allMessages" | "messages" | "on"> & {
  /** 差分のファイルに付いた会話の、PR の情報と、付けた行のまわり。 */
  readonly diff?: DiffExcerpt | undefined;
  readonly file: SyncedFileName;
  /** この会話でまとめて頼まれた、まだ返事のない会話。まとめて頼んだものでなければ undefined。 */
  readonly review?: readonly WaitingThread[] | undefined;
  readonly thread: CommentId;
};

/** 名乗っている AI。 */
type NamedAi = AiPresence & { readonly name: AiName };

interface Waiter {
  /** 名乗っている、ほかの AI。 */
  readonly others: readonly NamedAi[];
  /** 待っている AI の名前。名乗らなければ undefined。 */
  readonly name: AiName | undefined;
  readonly now: Instant;
}

/** 人の言葉が最後で、まだ解決していない会話。AI がリアクションで応えたものは、返事が済んだとみなす。 */
export const isWaitingForAi = ({ isResolved, messages }: CommentThread): boolean => {
  const last = messages.at(-1);
  if (isResolved || last?.by !== "user") {
    return false;
  }
  return !last.reactions.some(({ by }) => by === "ai");
};

const isTakenByOther = (
  { claim }: CommentThread,
  name: AiName | undefined,
  now: Instant,
): boolean => {
  if (name === undefined || claim === undefined || claim.name === name) {
    return false;
  }
  return !isExpired(claim, toWrittenAt(now));
};

/**
 * 待っている AI なら、すぐ応えられる。作業中なら、届いたばかりのときだけ待つ。
 * 受け取ってから「読んだ」と書くまでの間に、ほかの AI が先に引き受けないようにする。
 */
const canAnswerSoon = (
  { state }: AiPresence,
  writtenAt: WrittenAt | undefined,
  now: Instant,
): boolean => {
  if (state === "waiting") {
    return true;
  }
  return writtenAt !== undefined && now - Date.parse(writtenAt) < partnerMilliseconds;
};

/** ほかの AI に任せる会話か。「@名前」で呼んでいれば呼ばれた AI に、なければ最後に返事をした AI に任せる。 */
const isForOther = ({ messages }: CommentThread, { name, now, others }: Waiter): boolean => {
  const answered = messages.findLastIndex(({ by }) => by === "ai");
  const isCalled = (ai: AiName) =>
    messages.slice(answered + 1).some(({ text }) => isMentioned(text, ai));
  if (name !== undefined && isCalled(name)) {
    return false;
  }
  if (others.some((other) => isCalled(other.name))) {
    return true;
  }
  const lastAnswer = messages[answered];
  const partner =
    lastAnswer?.by === "ai" ? others.find((other) => other.name === lastAnswer.name) : undefined;
  return partner !== undefined && canAnswerSoon(partner, messages.at(-1)?.at, now);
};

const toWaiting = (
  file: SyncedFileName,
  { allMessages, id, messages, on }: CommentThread,
): WaitingThread => ({ allMessages, file, messages, on, thread: id });

/** この会話でまとめて頼まれた会話。人が頼んだものだけを数える。 */
const toReview = ({ allMessages, review }: CommentThread) =>
  allMessages[0]?.by === "user" ? review : undefined;

/**
 * まとめて頼んだ会話か。頼んだ先の会話と一緒に渡すので、1つずつは渡さない。
 * 頼んだ先に返事が付いた後に人が書き足したら、ふつうの会話に戻る。
 */
const createIsBundled = ({ deletedThreads, threads }: CommentLog) => {
  const bundled = new Set(
    [...threads, ...deletedThreads].flatMap((thread) => toReview(thread) ?? []),
  );
  const waiting = new Set(
    threads.flatMap((thread) => (isWaitingForAi(thread) ? (toReview(thread) ?? []) : [])),
  );
  return ({ id, messages }: CommentThread): boolean =>
    bundled.has(id) && (messages.length === 1 || waiting.has(id));
};

/**
 * 人のコメントに、まだ返事のない会話。
 * 自分の名前（name）を渡すと、ほかの AI が応えている途中の会話は出さない。
 * 「@名前」でほかの AI を呼んでいる会話も、その AI がいるあいだは出さない。いなければ、残った AI が応える。
 * 呼んでいなければ、最後に返事をした AI を相手とみなす。その AI が作業中のままなら、残った AI が応える。
 */
export const findWaitingThreads = (
  logs: readonly SyncedComments[],
  { ais, name, now }: Omit<Waiter, "others"> & { readonly ais: readonly AiPresence[] },
): readonly WaitingThread[] => {
  const others = ais.flatMap((ai) =>
    ai.name === undefined || ai.name === name ? [] : [{ name: ai.name, state: ai.state }],
  );
  return logs.flatMap(({ name: file, text }) => {
    const log = parseCommentLog(text);
    const isBundled = createIsBundled(log);
    return log.threads
      .filter(
        (thread) =>
          isWaitingForAi(thread) &&
          !isBundled(thread) &&
          !isTakenByOther(thread, name, now) &&
          !isForOther(thread, { name, now, others }),
      )
      .map((thread) => {
        const review = toReview(thread);
        return review === undefined
          ? toWaiting(file, thread)
          : {
              ...toWaiting(file, thread),
              review: log.threads
                .filter((current) => review.includes(current.id) && isWaitingForAi(current))
                .map((current) => toWaiting(file, current)),
            };
      });
  });
};

/** 人の最後の言葉に、まだだれも応えていない、name が担当の会話か。 */
export const isStillMine = (waiting: WaitingThread, text: CommentLines, name: AiName): boolean =>
  parseCommentLog(text).threads.some(
    ({ claim, id, isResolved, messages }) =>
      id === waiting.thread &&
      !isResolved &&
      claim?.name === name &&
      messages.at(-1)?.id === waiting.messages.at(-1)?.id,
  );

/**
 * AI が応えているあいだに人が書き足し、その後に AI の返事が付いた会話。そうでなければ undefined。
 * 最後が AI の返事になり、待っていても出てこないので、ここで見つける。
 */
export const withAddedMessages = (
  known: WaitingThread,
  text: CommentLines,
): WaitingThread | undefined => {
  const thread = parseCommentLog(text).threads.find(
    ({ id, isResolved }) => id === known.thread && !isResolved,
  );
  const messages = thread?.messages ?? [];
  const lastKnown = messages.findIndex(({ id }) => id === known.messages.at(-1)?.id);
  const added = lastKnown === -1 ? [] : messages.slice(lastKnown + 1);
  const isAnswered = added.at(-1)?.by === "ai";
  if (thread === undefined || !isAnswered || !added.some(({ by }) => by === "user")) {
    return undefined;
  }
  // まとめて頼まれた会話は、もう渡してある。
  return { ...known, allMessages: thread.allMessages, messages, review: undefined };
};

/** 渡した会話に、name が最後に書いた返事。リアクションだけで応えていれば、応えた人の言葉。 */
export const findAnswer = (
  known: WaitingThread,
  text: CommentLines,
  name: AiName,
): CommentId | undefined => {
  const thread = parseCommentLog(text).threads.find(({ id }) => id === known.thread);
  const messages = thread?.messages ?? [];
  const lastKnown = messages.findIndex(({ id }) => id === known.messages.at(-1)?.id);
  const added = lastKnown === -1 ? [] : messages.slice(lastKnown + 1);
  const answer = added.findLast((message) => message.by === "ai" && message.name === name);
  return (answer ?? messages[lastKnown])?.id;
};

/**
 * lastSent まで渡した会話の、続きだけにする。name が自分で書いた返事も、もう知っているので除く。
 * どこまで渡したか分からなければ、全部渡す。
 */
export const toUnsent = (
  waiting: WaitingThread,
  lastSent: CommentId | undefined,
  name: AiName,
): WaitingThread => {
  const sent = waiting.messages.findIndex(({ id }) => id === lastSent);
  if (sent === -1) {
    return waiting;
  }
  const messages = waiting.messages
    .slice(sent + 1)
    .filter((message) => message.by === "user" || message.name !== name);
  return { ...waiting, messages };
};

/**
 * AI が書いた形の発言は、人が確かめる対象にならない。もらったフォルダに仕込まれていても、
 * 画面で見えない指示は渡らないよう、見えない文字は番号にする。
 */
const toGivenText = ({ by, text }: CommentMessage): CommentText | ShownText =>
  by === "user" ? text : showInvisible(text);

/** AI が始めた会話なら、付けた文の前後は画面に出ず、人も確かめていないので渡さない。 */
const toGivenTarget = (on: CommentTarget, first: CommentMessage | undefined): unknown => {
  if (first?.by === "user" || typeof on !== "object") {
    return on;
  }
  if ("quote" in on) {
    return { quote: on.quote };
  }
  return "path" in on ? { ...on, path: showInvisible(on.path) } : on;
};

// oxlint-disable sort-keys
const toGivenMessages = ({ messages }: WaitingThread) =>
  messages.map((message) => ({ id: message.id, by: message.by, text: toGivenText(message) }));

/** まとめて頼まれた会話。PR の情報はどれも同じなので、頼んだ先の会話にだけ書く。 */
const toGivenReview = (waiting: WaitingThread) => ({
  thread: waiting.thread,
  on: toGivenTarget(waiting.on, waiting.allMessages[0]),
  lines: waiting.diff?.lines,
  messages: toGivenMessages(waiting),
});

/** 会話の場所を先に、言葉を後に書く。 */
export const toThreadLine = (waiting: WaitingThread): WaitingLine =>
  WaitingLineSchema.parse(
    JSON.stringify({
      file: waiting.file,
      replyIn: toCommentPath(waiting.file),
      thread: waiting.thread,
      on: toGivenTarget(waiting.on, waiting.allMessages[0]),
      diff: waiting.diff,
      messages: toGivenMessages(waiting),
      review: waiting.review?.map((current) => toGivenReview(current)),
    }),
  );
// oxlint-enable sort-keys
