import { describe, expect, it } from "vite-plus/test";
import { createRunInOrder } from "./run-in-order.ts";

describe("run in order", () => {
  it("starts a task only after the earlier ones have ended, even when they fail", async () => {
    const runInOrder = createRunInOrder();
    const events: string[] = [];
    const first = Promise.withResolvers<undefined>();
    const failing = runInOrder(async () => {
      events.push("first");
      await first.promise;
    });
    const second = runInOrder(async () => await Promise.resolve(events.push("second")));
    await Promise.resolve();
    first.reject(new Error("失敗"));
    await expect(failing).rejects.toThrow("失敗");
    await second;
    expect(events).toStrictEqual(["first", "second"]);
  });

  it("does not start the next task while the earlier one is running", async () => {
    const runInOrder = createRunInOrder();
    const first = Promise.withResolvers<string>();
    let isSecondStarted = false;
    const running = runInOrder(async () => await first.promise);
    const second = runInOrder(async () => {
      isSecondStarted = true;
      return await Promise.resolve("second");
    });
    await Promise.resolve();
    expect(isSecondStarted).toBeFalsy();
    first.resolve("first");
    await expect(Promise.all([running, second])).resolves.toStrictEqual(["first", "second"]);
  });
});
