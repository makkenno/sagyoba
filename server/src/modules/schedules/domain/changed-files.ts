import type { SyncedFile } from "#shared/synced-file.ts";
import type { FileRevision, SyncedFileName } from "#shared/values.ts";

type FileVersion = Pick<SyncedFile, "name" | "revision">;

/** 人が画面から書いた1回分。previous は書く前の版で、新しく作ったときは undefined。 */
interface PageWrite extends FileVersion {
  readonly previous: FileRevision | undefined;
}

/**
 * 前と比べて、新しくできたか、中身が変わったファイル。人が画面で変えただけのものは除く。
 * 前の版から、画面の書き込みだけをたどって今の版に着けば、ほかには誰も変えていない。
 */
export const toChangedFiles = (
  before: readonly FileVersion[],
  after: readonly FileVersion[],
  pageWrites: readonly PageWrite[],
): readonly SyncedFileName[] => {
  const revisions = new Map(before.map(({ name, revision }) => [name, revision]));
  const isChangedByOthers = ({ name, revision }: FileVersion): boolean => {
    const reached = new Set([revisions.get(name)]);
    for (const write of pageWrites) {
      if (write.name === name && reached.has(write.previous)) {
        reached.add(write.revision);
      }
    }
    return !reached.has(revision);
  };
  return after.filter((file) => isChangedByOthers(file)).map(({ name }) => name);
};
