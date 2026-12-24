import { ScheduleRunSchema, type ScheduleRun } from "#shared/schedules.ts";
import { expect, it, vi } from "vite-plus/test";
import { createRunArrivals, watchEndedRuns } from "./run-arrivals";

const startedAt = "2026-01-01T00:00:00.000Z";
const toRun = (id: string, kind: "running" | "stopped") =>
  ScheduleRunSchema.parse({
    id,
    outcome: kind === "running" ? { kind } : { endedAt: startedAt, files: [], kind },
    schedule: "daily",
    startedAt,
    title: "毎日の確認",
    trigger: "on-time",
  });

it("見始めた後に終わったものだけを、1回ずつ伝える", () => {
  const arrivals = createRunArrivals();
  const onEnd = vi.fn<(runs: readonly ScheduleRun[]) => void>();
  const stop = watchEndedRuns(arrivals, onEnd);

  arrivals.receive([toRun("b", "running"), toRun("a", "stopped")]);
  expect(onEnd).not.toHaveBeenCalled();

  arrivals.receive([toRun("b", "stopped"), toRun("a", "stopped")]);
  arrivals.receive([toRun("b", "stopped"), toRun("a", "stopped")]);
  expect(onEnd.mock.calls.map(([runs]) => runs.map(({ id }) => id))).toStrictEqual([["b"]]);

  stop();
  arrivals.receive([toRun("c", "stopped")]);
  expect(onEnd).toHaveBeenCalledTimes(1);
});
