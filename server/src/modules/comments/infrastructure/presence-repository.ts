import { createHash, randomUUID } from "node:crypto";
import { renameSync, rmSync } from "node:fs";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { AiActivitySchema } from "#shared/ai-activity.ts";
import type { AiActivity } from "#shared/ai-activity.ts";
import type { AiPresence } from "#shared/sync-protocol.ts";
import { AiNameSchema, orMissing, parseJson } from "#shared/values.ts";
import type { AiName } from "#shared/values.ts";
import { readEach, readFolderText } from "../../../adapters/read-text.ts";
import { createRunInOrder } from "../../../shared/run-in-order.ts";
import { InstantSchema } from "../../../shared/values.ts";
import type { PresenceMark, PresenceRepository } from "../application/ports.ts";

const beatMilliseconds = 5000;

const limits: Readonly<Record<AiPresence["state"], number>> = {
  /** 印の書き直しが止まってから、いなくなったとみなすまで。強制終了では印を消せない。 */
  waiting: 15_000,
  /** コメントを受け取った AI が、対応しているとみなす長さ。会話の担当が切れる長さと同じ。 */
  working: 10 * 60_000,
};

/**
 * AI がコメントを待っていることを、印のファイルに書き続ける。
 * コメントを受け取ったら startWorking で対応中の印に変え、待つのをやめるなら leave で消す。
 */
const announceWaiting = async (
  directory: string,
  name: AiName | undefined,
): Promise<PresenceMark> => {
  const key = createHash("sha256")
    .update(name ?? "")
    .digest("hex")
    .slice(0, 16);
  const target = path.join(directory, `${key}.json`);
  await mkdir(directory, { recursive: true });
  const runInOrder = createRunInOrder();
  let activity: AiActivity | undefined;
  let hasLeft = false;
  const write = async (state: AiPresence["state"]) => {
    await runInOrder(async () => {
      // 書きかけを読まれないよう、別の名前で書いてから置き換える。
      const draft = path.join(directory, `${randomUUID()}.draft`);
      await writeFile(draft, JSON.stringify({ activity, at: Date.now(), name, state }));
      // いなくなった後に、印を書き戻さない。確かめてから置き換えるまでに、leave を挟ませない。
      if (hasLeft) {
        rmSync(draft, { force: true });
      } else {
        renameSync(draft, target);
      }
    });
  };
  let beat = write("waiting");
  await beat;
  const tryWrite = async () => {
    try {
      await write("waiting");
    } catch {
      // 印は知らせるだけのものなので、書けなくても待つのは続ける。
    }
  };
  const timer = setInterval(() => {
    beat = tryWrite();
  }, beatMilliseconds);

  return {
    leave: () => {
      hasLeft = true;
      clearInterval(timer);
      rmSync(target, { force: true });
    },
    showActivity: async (next) => {
      activity = next;
      await write("working");
    },
    startWorking: async () => {
      clearInterval(timer);
      await beat;
      await write("working");
    },
  };
};

/** 印の時刻が、この PC の時計より進んでいてもよい長さ。ほかの PC と時計が少しずれることがある。 */
const maxAheadMilliseconds = 60_000;

/** 印のファイルの中身。名乗らない AI には、名前がない。 */
const MarkSchema = z.object({
  activity: orMissing(AiActivitySchema),
  at: InstantSchema,
  name: orMissing(AiNameSchema),
  state: z.enum(["waiting", "working"]),
});

const toPresence = (text: string | undefined): AiPresence | undefined => {
  const { data } = MarkSchema.safeParse(parseJson(text));
  if (data === undefined) {
    return undefined;
  }
  // ずっと先の時刻を書いた印は、いつまでも古くならず、いない AI がいるように見える。
  const age = Date.now() - data.at;
  if (age >= limits[data.state] || age < -maxAheadMilliseconds) {
    return undefined;
  }
  const { activity, name, state } = data;
  return activity === undefined ? { name, state } : { activity, name, state };
};

const readPresence = async (directory: string): Promise<readonly AiPresence[]> => {
  const files = await readdir(directory).catch(() => []);
  const marks = await readEach(
    files.filter((file) => file.endsWith(".json")).toSorted(),
    async (file) => toPresence(await readFolderText(path.join(directory, file))),
  );
  return marks.filter((mark) => mark !== undefined);
};

/** AI がいる印を、図のフォルダの中のファイルで知らせ合う。 */
export const createPresenceRepository = (root: string): PresenceRepository => {
  const directory = path.join(root, ".sagyoba", "presence");
  return {
    announce: async (name) => await announceWaiting(directory, name),
    read: async () => await readPresence(directory),
  };
};
