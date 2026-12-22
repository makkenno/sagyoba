import type { SyncedFile } from "#shared/synced-file.ts";
import type { FileLayout, FolderChange, Subfolder } from "#shared/folders.ts";
import type { FileRevision, FileText, SyncedFileName } from "#shared/values.ts";
import type { DocumentText, FilePath } from "../../../shared/values.ts";

/** ファイルに付いているものを、渡した場所に移す。 */
interface AttachmentMoves {
  readonly moveAnswers: (target: FilePath) => Promise<void>;
  readonly moveComments: (target: FilePath) => Promise<void>;
}

/** 図とノートのファイルの置き場所。 */
export interface FileRepository {
  /** ファイルかフォルダを動かす、フォルダを作る、消す。できなければ失敗する。 */
  readonly changeFolder: (change: FolderChange) => Promise<void>;
  readonly list: () => Promise<readonly SyncedFile[]>;
  /** ごみ箱に移す。付いているものも、移し先を渡して移させる。 */
  readonly moveToTrash: (name: SyncedFileName, moves: AttachmentMoves) => Promise<void>;
  /** 内部のフォルダと、AI が読む説明を用意する。 */
  readonly prepare: (aiGuide: DocumentText) => Promise<void>;
  readonly read: (name: SyncedFileName) => Promise<SyncedFile | undefined>;
  /** フォルダと、ファイルの置き場所。 */
  readonly readLayout: () => Promise<FileLayout>;
  /** 中身を置き換え、新しい版を返す。まだないファイルは、folder に作る。 */
  readonly replace: (
    name: SyncedFileName,
    text: FileText,
    folder?: Subfolder,
  ) => Promise<FileRevision>;
  readonly writeState: (state: unknown) => Promise<void>;
}
