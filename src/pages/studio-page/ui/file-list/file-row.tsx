import type { FolderChange, Subfolder } from "#shared/folders.ts";
import type { StudioFileSummary } from "../../../../entities/flowchart";
import type { countThreads } from "../../model/comments/comments";
import type { useWorkingAis } from "../../model/comments/working-ais";
import { toFileName } from "../../model/file-sync/file-identity";
import { FileListButtons } from "../file-list-buttons";
import { FileListItem } from "../file-list-item";
import { MoveFileMenu } from "./move-file-menu";
import type { FolderDrag } from "./use-folder-drag";

export type FileRowActions = {
  readonly canChange: boolean;
  readonly change: (change: FolderChange) => void;
  readonly commentCounts: ReturnType<typeof countThreads>;
  readonly drag: FolderDrag;
  readonly findFolder: (id: string) => Subfolder | undefined;
  readonly folders: readonly Subfolder[];
  readonly onDeleteFile: (id: string) => void;
  readonly onRenameFile: (id: string, title: string) => void;
  readonly onSelectFile: (id: string) => void;
  /** 右に並べて開く。もう開いていれば閉じる。 */
  readonly onToggleSide: (id: string) => void;
  readonly pinnedIds: ReadonlySet<string>;
  readonly selectedStudioFileId: string | undefined;
  /** 右に並べて開いているもの。 */
  readonly sideDocumentId: string | undefined;
  readonly studioFiles: readonly StudioFileSummary[];
  readonly workingAis: ReturnType<typeof useWorkingAis>;
};

type FileRowProps = {
  readonly actions: FileRowActions;
  readonly file: StudioFileSummary;
  /** ピン留めか検索で、フォルダの外に出しているか。入っているフォルダの名前を添える。 */
  readonly isOutside: boolean;
};

/** 一覧の1行。 */
export function FileRow({ actions, file, isOutside }: FileRowProps) {
  const { id, title } = file;
  const name = toFileName(id);
  const folder = actions.findFolder(id);
  return (
    <div
      className="diagram-list-row"
      {...(name !== undefined && actions.drag.toDragProps({ folder, kind: "file", name }))}
    >
      <FileListItem
        commentCounts={actions.commentCounts.get(name ?? "")}
        diagram={file}
        folder={isOutside ? folder : undefined}
        isSelected={id === actions.selectedStudioFileId}
        isTitleShared={actions.studioFiles.some(
          (other) => other.id !== id && other.title === title,
        )}
        onRename={(next) => {
          actions.onRenameFile(id, next);
        }}
        onSelect={() => {
          actions.onSelectFile(id);
        }}
        workingAis={actions.workingAis.get(name ?? "")}
      />
      {actions.canChange && name !== undefined && actions.folders.length > 0 && (
        <MoveFileMenu
          folder={folder}
          folders={actions.folders}
          name={name}
          title={title}
          onChange={actions.change}
        />
      )}
      <FileListButtons
        canOpenInSide={id !== actions.selectedStudioFileId}
        diagram={file}
        isInSide={id === actions.sideDocumentId}
        isPinned={actions.pinnedIds.has(id)}
        onDelete={() => {
          actions.onDeleteFile(id);
        }}
        onToggleSide={() => {
          actions.onToggleSide(id);
        }}
      />
    </div>
  );
}
