import type { ScheduleRun } from "#shared/schedules.ts";
import { toEndedRuns } from "./ended-runs";

type RunsListener = (runs: readonly ScheduleRun[]) => void;
export type RunArrivals = ReturnType<typeof createRunArrivals>;

/** サーバーから予定の記録が届いたことを、画面の描画とは別に知らせる。 */
export function createRunArrivals() {
  const listeners = new Set<RunsListener>();
  return {
    receive: (runs: readonly ScheduleRun[]) => {
      for (const listener of listeners) listener(runs);
    },
    /** 返した関数でやめる。 */
    subscribe: (listener: RunsListener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** 見始めた後に終わったものだけを、新しい順に伝える。返した関数でやめる。 */
export function watchEndedRuns(arrivals: RunArrivals, onEnd: RunsListener): () => void {
  let known: ReadonlySet<string> | undefined;
  return arrivals.subscribe((runs) => {
    const ended = toEndedRuns(runs);
    const before = known;
    known = new Set([...(before ?? []), ...ended.map(({ id }) => id)]);
    // はじめの一覧にあるものは、開く前に終わっていた。
    const arrived = ended.filter(({ id }) => before?.has(id) === false);
    if (arrived.length > 0) onEnd(arrived);
  });
}
