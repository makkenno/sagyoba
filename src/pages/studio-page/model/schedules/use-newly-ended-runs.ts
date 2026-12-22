import { useEffect, useEffectEvent, useRef } from "react";
import type { ScheduleRun } from "#shared/schedules.ts";
import { toEndedRuns } from "./ended-runs";

/** 画面を開いた後に終わったものだけを、新しい順に伝える。runs は、つながるまで undefined。 */
export function useNewlyEndedRuns(
  runs: readonly ScheduleRun[] | undefined,
  onEnd: (runs: readonly ScheduleRun[]) => void,
): void {
  const known = useRef<ReadonlySet<string>>(undefined);
  const end = useEffectEvent(onEnd);

  useEffect(() => {
    if (runs === undefined) return;
    const ended = toEndedRuns(runs);
    const before = known.current;
    known.current = new Set([...(before ?? []), ...ended.map(({ id }) => id)]);
    // はじめの一覧にあるものは、開く前に終わっていた。
    const arrived = ended.filter(({ id }) => before?.has(id) === false);
    if (arrived.length > 0) end(arrived);
  }, [runs]);
}
