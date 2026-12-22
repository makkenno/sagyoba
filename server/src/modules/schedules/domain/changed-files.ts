import type { SyncedFile } from "#shared/synced-file.ts";
import type { SyncedFileName } from "#shared/values.ts";

type FileVersion = Pick<SyncedFile, "name" | "revision">;

/** 前と比べて、新しくできたか、中身が変わったファイル。 */
export const toChangedFiles = (
  before: readonly FileVersion[],
  after: readonly FileVersion[],
): readonly SyncedFileName[] => {
  const revisions = new Map(before.map(({ name, revision }) => [name, revision]));
  return after
    .filter(({ name, revision }) => revisions.get(name) !== revision)
    .map(({ name }) => name);
};
