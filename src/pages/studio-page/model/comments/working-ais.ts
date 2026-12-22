import { useEffect, useState } from "react";
import { isExpired, type CommentThread } from "#shared/comment-log.ts";
import { WrittenAtSchema, type AiName, type WrittenAt } from "#shared/values.ts";
import type { CommentLogs } from "../file-sync/comment-log-store";
import { readCommentLog } from "./read-comment-log";

const clockMilliseconds = 30_000;

export function useWorkingAis(logs: CommentLogs): ReadonlyMap<string, readonly AiName[]> {
  return findWorkingAis(logs, useNow());
}

/** 止まった AI の印が残らないよう、定期的に見直す今の時刻。 */
export function useNow(): WrittenAt {
  const [now, setNow] = useState(readNow);
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(readNow());
    }, clockMilliseconds);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now;
}

/** ファイルごとの、今コメントに対応している AI の名前。いないファイルは入れない。 */
export function findWorkingAis(
  logs: CommentLogs,
  now: WrittenAt,
): ReadonlyMap<string, readonly AiName[]> {
  return new Map(
    [...logs].flatMap(([fileName, text]) => {
      const names = findWorkingAiNames(readCommentLog(fileName, text).threads, now);
      return names === undefined ? [] : [[fileName, names] as const];
    }),
  );
}

/** 会話のどれかに今対応している AI の名前。いなければ undefined。 */
export function findWorkingAiNames(
  threads: readonly CommentThread[],
  now: WrittenAt,
): readonly AiName[] | undefined {
  const names = new Set(threads.flatMap((thread) => findWorkingAi(thread, now) ?? []));
  return names.size === 0 ? undefined : [...names];
}

/** 今この会話に対応している AI の名前。 */
export function findWorkingAi(
  { claim, isResolved }: CommentThread,
  now: WrittenAt,
): AiName | undefined {
  return claim === undefined || isResolved || isExpired(claim, now) ? undefined : claim.name;
}

function readNow(): WrittenAt {
  return WrittenAtSchema.parse(new Date().toISOString());
}
