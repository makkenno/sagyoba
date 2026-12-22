import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { AiActivitySchema } from "#shared/ai-activity.ts";
import { AiNameSchema } from "#shared/values.ts";
import { createPresenceRepository } from "../../src/modules/comments/infrastructure/presence-repository.ts";

let root = "";

const announceWaiting = async (name: string) =>
  await createPresenceRepository(root).announce(AiNameSchema.parse(name));

const readPresence = async () => await createPresenceRepository(root).read();

describe("presence", () => {
  beforeEach(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), "ai-presence-"));
  });

  afterEach(async () => {
    await rm(root, { force: true, recursive: true });
  });

  it("shows AI while it waits and works, and forgets it when it leaves", async () => {
    await expect(readPresence()).resolves.toStrictEqual([]);
    const aoi = await announceWaiting("Aoi");
    await expect(readPresence()).resolves.toStrictEqual([{ name: "Aoi", state: "waiting" }]);
    await aoi.startWorking();
    await expect(readPresence()).resolves.toStrictEqual([{ name: "Aoi", state: "working" }]);
    const again = await announceWaiting("Aoi");
    await expect(readPresence()).resolves.toStrictEqual([{ name: "Aoi", state: "waiting" }]);
    again.leave();
    await expect(readPresence()).resolves.toStrictEqual([]);
  });

  it("shows what AI is doing until it leaves, also while it renews its mark", async () => {
    const aoi = await announceWaiting("Aoi");
    await aoi.startWorking();
    const activity = AiActivitySchema.parse({ action: "read", detail: " a.ts\n" });
    await aoi.showActivity(activity);
    await aoi.startWorking();
    await expect(readPresence()).resolves.toStrictEqual([
      { activity: { action: "read", detail: "a.ts" }, name: "Aoi", state: "working" },
    ]);
    const late = aoi.showActivity(activity);
    aoi.leave();
    await late;
    await expect(readPresence()).resolves.toStrictEqual([]);
    await expect(readdir(path.join(root, ".sagyoba/presence"))).resolves.toStrictEqual([]);
  });

  it("ignores marks that stopped being updated, and broken ones", async () => {
    const aoi = await announceWaiting("Aoi");
    aoi.leave();
    const directory = path.join(root, ".sagyoba/presence");
    const at = Date.now() - 60_000;
    await writeFile(
      path.join(directory, "a.json"),
      JSON.stringify({ at, name: "Ren", state: "waiting" }),
    );
    await writeFile(path.join(directory, "b.json"), "{");
    await writeFile(
      path.join(directory, "c.json"),
      JSON.stringify({ at: Date.now() + 3_600_000, name: "Mio", state: "waiting" }),
    );
    await expect(readdir(directory)).resolves.toHaveLength(3);
    await expect(readPresence()).resolves.toStrictEqual([]);
  });
});
