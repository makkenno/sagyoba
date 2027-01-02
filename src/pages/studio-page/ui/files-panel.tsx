import { t } from "../../../shared/lib/i18n";
import { useState, type ComponentProps, type ReactNode } from "react";
import type { StudioFileSummary } from "../../../entities/flowchart";
import { FilesPanelActions } from "./files-panel-actions";
import { UnreadableFileList } from "./unreadable-file-list";
import { FileDialogs, type OpenedDialog } from "./file-list/file-dialogs";
import { FileListTools } from "./file-list/file-list-tools";
import { SearchableFileList } from "./file-list/searchable-file-list";
import { useHeldWhilePressed } from "./file-list/use-held-while-pressed";
import { usePanelFolders } from "./file-list/use-panel-folders";

type FilesPanelProps = Pick<ComponentProps<typeof FileDialogs>, "onCreateFile" | "onImportFile"> & {
  readonly fileSync: Pick<
    ComponentProps<typeof SearchableFileList>,
    "commentLogs" | "receivedFiles"
  > & {
    readonly isConnected: boolean;
    readonly folders: Parameters<typeof usePanelFolders>[0];
    readonly unreadableFiles: ComponentProps<typeof UnreadableFileList>["files"];
  };
  /** 一覧の上に出す、アプリの名前と設定。 */
  readonly header: ReactNode;
  readonly studioFiles: readonly StudioFileSummary[];
  readonly onDeleteFile: (id: string) => void;
  readonly onDuplicateFile: (id: string) => void;
  /** 検索で見つかった行を見せる。 */
  readonly onOpenLine: ComponentProps<typeof SearchableFileList>["onOpenLine"];
  /** 検索で見つかったコメントの会話を開く。 */
  readonly onOpenThread: ComponentProps<typeof SearchableFileList>["onOpenThread"];
  readonly onRenameFile: (id: string, title: string) => void;
  readonly onSelectFile: (id: string) => void;
  readonly selectedStudioFileId: string | undefined;
  /** 右に並べて開いているもの。 */
  readonly side: {
    readonly document: { readonly id: string } | undefined;
    readonly toggle: (id: string) => void;
  };
};

/** 左のメニュー。AI の様子と設定、ファイルの一覧。 */
export function FilesPanel({
  studioFiles,
  fileSync,
  header,
  onCreateFile,
  onImportFile,
  onOpenLine,
  onSelectFile,
  side,
  ...list
}: FilesPanelProps) {
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<OpenedDialog>();
  const { folders } = fileSync;
  const panelFolders = usePanelFolders(folders, () => {
    setDialog("create");
  });
  // 押しているあいだに行が動くと、押したファイルが開かない。行の並びと高さを決めるものを、まとめて止める。
  const { onPointerDown, value: shown } = useHeldWhilePressed({
    commentLogs: fileSync.commentLogs,
    layout: folders.layout,
    receivedFiles: fileSync.receivedFiles,
    studioFiles,
  });
  const latestFiles = new Map(studioFiles.map((file) => [file.id, file]));

  return (
    <section className="app-panel diagrams-panel" aria-label={t("ファイル")}>
      <div className="app-panel-header diagrams-panel-header">
        {header}
        <FilesPanelActions
          onCreate={panelFolders.startCreating}
          onImport={() => {
            setDialog("import");
          }}
        />
        <FileListTools
          query={query}
          onAddFolder={folders.canChange ? panelFolders.startAdding : undefined}
          onChangeQuery={setQuery}
        />
      </div>

      <div className="diagrams-panel-list" onPointerDown={onPointerDown}>
        <SearchableFileList
          {...list}
          commentLogs={shown.commentLogs}
          folders={{ ...panelFolders.list, layout: shown.layout }}
          query={query}
          receivedFiles={shown.receivedFiles}
          sideDocumentId={side.document?.id}
          // 変えた名前はすぐに出す。検索中は、名前が変わると並びも変わるので、名前も止める。
          studioFiles={
            query === ""
              ? shown.studioFiles.map((file) => latestFiles.get(file.id) ?? file)
              : shown.studioFiles
          }
          // 押しているあいだに消えたファイルは開けない。今開いているものを閉じないよう、何もしない。
          onOpenLine={(line) => {
            if (latestFiles.has(line.diagramId)) onOpenLine(line);
          }}
          onSelectFile={(id) => {
            if (latestFiles.has(id)) onSelectFile(id);
          }}
          onToggleSide={side.toggle}
        />
        <UnreadableFileList files={fileSync.unreadableFiles} />
      </div>
      <FileDialogs
        createFolder={panelFolders.createFolder}
        isConnected={fileSync.isConnected}
        opened={dialog}
        onClose={() => {
          setDialog(undefined);
        }}
        onCreateFile={onCreateFile}
        onImportFile={onImportFile}
      />
    </section>
  );
}
