import { Stack, UnstyledButton } from "@mantine/core";
import { ChevronRight, Folder, FolderOpen } from "lucide-react";
import { toParentFolder, type Subfolder } from "#shared/folders.ts";
import { t } from "../../../../shared/lib/i18n";
import { toFileName } from "../../model/file-sync/file-identity";
import { toFilesInside, type FolderNaming, type FolderNode } from "../../model/file-tree";
import { FileRow } from "./file-row";
import { FolderMenu } from "./folder-menu";
import { FolderNameInput } from "./folder-name-input";
import type { FileListActions } from "./use-file-list";

type FolderProps = { readonly actions: FileListActions; readonly node: FolderNode };

/** 一覧のフォルダ1つと、その中身。 */
export function FolderSection({ actions, node }: FolderProps) {
  const { drag, naming } = actions;
  const { name, path } = node;
  const isAdding = isNaming(naming, "create", path);
  // 名前を入力する欄を隠さない。
  const isOpen = isAdding || !actions.isClosed(path);

  return (
    <section
      aria-label={t("フォルダ「{0}」", name)}
      className="folder-section"
      data-drop={drag.isDropPlace(path)}
      data-folder={path}
      {...drag.toDropProps(path)}
    >
      <div className="folder-row" {...drag.toDragProps({ kind: "folder", path })}>
        {isNaming(naming, "rename", path) ? (
          <FolderNameInput actions={actions} parent={toParentFolder(path)} renamed={node} />
        ) : (
          <FolderToggle actions={actions} isOpen={isOpen} node={node} />
        )}
        {actions.canChange && <FolderMenu actions={actions} node={node} />}
      </div>
      {isOpen && <FolderContent actions={actions} isAdding={isAdding} node={node} />}
    </section>
  );
}

function isNaming(
  naming: FolderNaming | undefined,
  kind: FolderNaming["kind"],
  path: Subfolder,
): boolean {
  if (naming === undefined || naming.kind !== kind) return false;
  return (naming.kind === "create" ? naming.parent : naming.path) === path;
}

/** フォルダの名前。押すと開け閉めする。 */
function FolderToggle({ actions, isOpen, node }: FolderProps & { readonly isOpen: boolean }) {
  const inside = toFilesInside(node);
  const hasSelected = inside.some(({ id }) => id === actions.selectedStudioFileId);
  const Icon = isOpen ? FolderOpen : Folder;
  return (
    <UnstyledButton
      aria-expanded={isOpen}
      className="folder-toggle"
      data-has-selected={!isOpen && hasSelected}
      onClick={() => {
        actions.setClosed(node.path, isOpen);
      }}
    >
      <ChevronRight aria-hidden="true" className="folder-chevron" size={14} />
      <Icon aria-hidden="true" size={16} />
      <span className="folder-name">{node.name}</span>
      <span className="folder-count">{inside.length}</span>
      {!isOpen && <UnreadCount count={countUnread(actions, inside)} />}
    </UnstyledButton>
  );
}

function FolderContent({
  actions,
  isAdding,
  node: { files, folders, path },
}: FolderProps & { readonly isAdding: boolean }) {
  return (
    <Stack className="folder-content" gap="xs">
      {isAdding && <FolderNameInput actions={actions} parent={path} />}
      {folders.map((child) => (
        <FolderSection key={child.path} actions={actions} node={child} />
      ))}
      {files.map((file) => (
        <FileRow key={file.id} actions={actions} file={file} isOutside={false} />
      ))}
      {folders.length + files.length === 0 && !isAdding && (
        <p className="folder-empty">{t("ファイルはありません")}</p>
      )}
    </Stack>
  );
}

function countUnread(
  { commentCounts }: FileListActions,
  files: readonly { readonly id: string }[],
): number {
  return files.reduce(
    (total, { id }) => total + (commentCounts.get(toFileName(id) ?? "")?.unread ?? 0),
    0,
  );
}

/** 閉じたフォルダの中に、まだ読んでいない返事があることを知らせる。 */
function UnreadCount({ count }: { readonly count: number }) {
  return count > 0 && <span className="diagram-list-unread">{t("AI から {0}件", count)}</span>;
}
