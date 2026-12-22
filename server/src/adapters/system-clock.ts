import { setTimeout as sleep } from "node:timers/promises";
import type { Clock } from "../shared/clock.ts";
import { InstantSchema } from "../shared/values.ts";

export const systemClock: Clock = {
  now: () => InstantSchema.parse(Date.now()),
  repeat: (interval, task) => {
    const timer = setInterval(task, interval);
    return () => {
      clearInterval(timer);
    };
  },
  sleep: async (duration) => {
    await sleep(duration);
  },
};
