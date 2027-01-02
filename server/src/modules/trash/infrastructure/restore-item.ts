import { lstatSync } from "node:fs";
import { mkdir, rename } from "node:fs/promises";
import path from "node:path";
import { toComparableName } from "#shared/folders.ts";
import type { FileLayout } from "#shared/folders.ts";
import { toAnswerPath, toCommentPath } from "#shared/sync-protocol.ts";
import { maxFileNameLength, SyncedFileNameSchema } from "#shared/values.ts";
import type { SyncedFileName } from "#shared/values.ts";
import { moveFile } from "../../../adapters/move-file.ts";

const isPresent = (target: string): boolean =>
  lstatSync(target, { throwIfNoEntry: false }) !== undefined;

/** 「ノート.md」がもうあれば「ノート-2.md」のような、まだ使われていない名前。 */
export const findFreeName = (
  directory: string,
  { places, repeated }: FileLayout,
  name: SyncedFileName,
): SyncedFileName => {
  const used = new Set([...places, ...repeated].map((place) => toComparableName(place.name)));
  // 残っている別のファイルのコメントなどが付かないよう、それもない名前にする。
  const isUsed = (candidate: SyncedFileName) =>
    used.has(toComparableName(candidate)) ||
    [candidate, toCommentPath(candidate), toAnswerPath(candidate)].some((file) =>
      isPresent(path.join(directory, file)),
    );
  const { ext, name: base } = path.parse(name);
  let candidate = name;
  for (let index = 2; isUsed(candidate); index += 1) {
    const suffix = `-${String(index)}${ext}`;
    // 長い名前は、番号が入るように短くする。絵文字などの途中で切れたら、残った半分も除く。
    const short = base.slice(0, maxFileNameLength - suffix.length).replace(/\p{Surrogate}$/u, "");
    candidate = SyncedFileNameSchema.parse(`${short}${suffix}`);
  }
  return candidate;
};

/** ごみ箱のファイル（from）を、付いていたコメントや、HTML の中で選んだものと一緒に、図のフォルダの直下に戻す。 */
export const restoreItem = async (
  directory: string,
  from: string,
  name: SyncedFileName,
): Promise<void> => {
  const attachments = [
    { from: `${from}.jsonl`, to: path.join(directory, toCommentPath(name)) },
    { from: `${from}.json`, to: path.join(directory, toAnswerPath(name)) },
  ];
  try {
    for (const attachment of attachments) {
      // 途中で失敗したときに戻せるよう、順に移す。
      // oxlint-disable-next-line no-await-in-loop
      await mkdir(path.dirname(attachment.to), { recursive: true });
      // oxlint-disable-next-line no-await-in-loop
      await moveFile(attachment.from, attachment.to);
    }
    // 画面にファイルが出たときに、コメントもそろっているよう、最後に移す。
    await rename(from, path.join(directory, name));
  } catch (error) {
    await Promise.all(
      attachments.map(async (attachment) => {
        await moveFile(attachment.to, attachment.from);
      }),
    );
    throw error;
  }
};
