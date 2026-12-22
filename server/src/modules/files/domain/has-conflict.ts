import type { FileVersion, FileWriteRequest } from "#shared/synced-file.ts";

/** 編集のもとにした版が、今のファイルと違うか。どちらもなければ、新しく作るところ。 */
export const hasConflict = (
  file: FileVersion | undefined,
  { baseRevision }: Pick<FileWriteRequest, "baseRevision">,
): boolean => file?.revision !== baseRevision;
