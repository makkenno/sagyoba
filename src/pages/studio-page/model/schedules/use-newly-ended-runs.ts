import { useEffect, useEffectEvent } from "react";
import type { ScheduleRun } from "#shared/schedules.ts";
import { watchEndedRuns, type RunArrivals } from "./run-arrivals";

/** 画面を開いた後に終わったものだけを、新しい順に伝える。 */
export function useNewlyEndedRuns(
  arrivals: RunArrivals,
  onEnd: (runs: readonly ScheduleRun[]) => void,
): void {
  const end = useEffectEvent(onEnd);

  useEffect(
    () =>
      watchEndedRuns(arrivals, (runs) => {
        end(runs);
      }),
    [arrivals],
  );
}
