import { describe, expect, it } from "vite-plus/test";
import { AiActivitySchema } from "#shared/ai-activity.ts";
import { WrittenAtSchema } from "#shared/values.ts";
import { createStepRecorder } from "./step-recorder.ts";

const at = WrittenAtSchema.parse("2026-01-31T09:00:00Z");
const later = WrittenAtSchema.parse("2026-01-31T09:00:05Z");

const record = (...activities: readonly object[]) => {
  const recorder = createStepRecorder();
  for (const [index, activity] of activities.entries()) {
    recorder.add(AiActivitySchema.parse(activity), index === 0 ? at : later);
  }
  return recorder.list();
};

describe("the steps of AI", () => {
  it("keeps one step for the start and the end of the same work", () => {
    const run = { action: "run", detail: "ls" };
    expect(record(run, run, { action: "run", detail: "pwd" })).toStrictEqual([
      { activity: run, at },
      { activity: { action: "run", detail: "pwd" }, at: later },
    ]);
    const search = { action: "web", detail: "天気" };
    expect(record({ action: "web" }, search)).toStrictEqual([{ activity: search, at }]);
  });

  it("drops the oldest steps when there are too many", () => {
    const steps = record(
      ...Array.from({ length: 1001 }, (_, index) => ({ action: "say", detail: String(index) })),
    );
    expect(steps).toHaveLength(1000);
    expect(steps[0]?.activity.detail).toBe("1");
  });
});
