import { createHash } from "node:crypto";
import type { Hash } from "node:crypto";
import { appendFile, mkdir, realpath } from "node:fs/promises";
import path from "node:path";
import { toConfigPath } from "../../../adapters/config-path.ts";
import { readText } from "../../../adapters/read-text.ts";
import type { ConfirmedMessages } from "../application/ports.ts";
import type { MessageKey } from "../domain/unconfirmed.ts";

/** 1行に1件。言葉はここに残さず、照らし合わせるための値だけを書く。 */
const fileName = "confirmed-comments.txt";

/** JSON の文字列の中に書く形。 */
const toJsonInner = (text: string): string => JSON.stringify(text).slice(1, -1);

/**
 * [folder, やり取りの全部の文] の JSON から決まる値にする関数。
 * 会話の続きは、1つ前までの計算に足すだけにして、長い会話でも同じ所を計算し直さない。
 */
const createKeyHasher = (folder: string) => {
  const start = createHash("sha256").update(`[${JSON.stringify(folder)},"`);
  const hashes = new Map<MessageKey, Hash>();
  return (key: MessageKey): string => {
    const rest: MessageKey[] = [];
    let known: MessageKey | undefined = key;
    while (known !== undefined && !hashes.has(known)) {
      rest.push(known);
      known = known.previous;
    }
    let hash = (known === undefined ? undefined : hashes.get(known)) ?? start;
    for (const next of rest.toReversed()) {
      hash = hash.copy().update(toJsonInner(next.part));
      hashes.set(next, hash);
    }
    return hash.copy().update('"]').digest("hex");
  };
};

/**
 * この PC の画面で書いたか、確かめたコメントの記録。図のフォルダの外に置くので、もらったフォルダからは足せない。
 * 記録は PC に1つなので、ほかのフォルダに写したコメントが通らないよう、フォルダの場所も含めて見分ける。
 */
export const createConfirmedMessages = (directory: string): ConfirmedMessages => {
  const createToLine = async () => createKeyHasher(await realpath(directory));
  return {
    add: async (keys) => {
      if (keys.length === 0) {
        return;
      }
      const toLine = await createToLine();
      const file = toConfigPath(fileName);
      await mkdir(path.dirname(file), { mode: 0o700, recursive: true });
      // いくつもの Sagyoba が同時に書いても消えないよう、後ろに足すだけにする。
      await appendFile(file, keys.map((key) => `${toLine(key)}\n`).join(""), { mode: 0o600 });
    },
    findMissing: async (keys) => {
      if (keys.length === 0) {
        return new Set();
      }
      const toLine = await createToLine();
      const lines = new Set(((await readText(toConfigPath(fileName))) ?? "").split("\n"));
      return new Set(keys.filter((key) => !lines.has(toLine(key))));
    },
  };
};
